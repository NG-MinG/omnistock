package vn.omnistock.tenancy.internal;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.TenantContext;

/**
 * Cửa vào duy nhất của khách không đăng nhập (docs/specs/ORD-3). Mã chỉ mở phạm vi một cửa hàng;
 * module nhận request vẫn phải tự tìm theo mã trước khi trả bất cứ gì.
 */
@RequiredArgsConstructor
class GuestAccessFilter extends OncePerRequestFilter {
  static final String PUBLIC_PATH = "/api/v1/public/";

  /**
   * Ảnh mặt hàng (docs/specs/CAT-4): không cần mã và không mở phạm vi cửa hàng. Lọt nhầm đường khác
   * vào đây cũng không sao, vì thiếu {@link Guest} thì controller từ chối.
   */
  private static final String PHOTOS = PUBLIC_PATH + "photos/";

  /** Đăng ký chạy thí điểm (docs/specs/LND-1): người gửi chưa thuộc cửa hàng nào. */
  private static final String PILOT = PUBLIC_PATH + "pilot-requests/";

  /** Trang đặt hàng (docs/specs/ORD-3): một mã cho mọi khách nên không đếm theo mã. */
  private static final String SHOP = PUBLIC_PATH + "shop";

  /**
   * Thẻ xem trước khi dán đường dẫn lên Facebook, Zalo (docs/specs/CHN-9). Máy của họ không gửi
   * header nào nên mã nằm trên đường dẫn; chỉ đọc, và chỉ trả thứ ai mở trang cũng thấy.
   */
  private static final String SHARE = PUBLIC_PATH + "share/";

  /** Khách tự điền thông tin hóa đơn (docs/specs/EIN-1): mã nằm trên phiếu của một bill. */
  private static final String BILL = PUBLIC_PATH + "invoice";

  /** Hai đường hỏi bản đồ (docs/specs/ORD-5): mỗi lượt tốn tiền nên giới hạn chặt hơn. */
  private static final Set<String> MAPS = Set.of(SHOP + "/places", SHOP + "/delivery-quotes");

  static final String GUEST = Guest.class.getName();

  /** Không trùng băm nào, nên không thấy đơn của ai. */
  private static final String NO_DEVICE = "";

  private static final Pattern DEVICE_KEY = Pattern.compile("[A-Za-z0-9_-]{22,64}");

  private final TenantRepository tenants;
  private final RequestLimitFilter limits;
  private final HandlerExceptionResolver errors;

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    return !request.getRequestURI().startsWith(PUBLIC_PATH);
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (request.getRequestURI().startsWith(PHOTOS)) {
      if (limits.allowPhotos(request.getRemoteAddr(), response)) {
        chain.doFilter(request, response);
      }
      return;
    }
    if (request.getRequestURI().startsWith(PILOT)) {
      if (limits.allowPilotRequest(request.getRemoteAddr(), response)) {
        chain.doFilter(request, response);
      }
      return;
    }
    if (!limits.allowAddress(request.getRemoteAddr(), response)) {
      return;
    }
    if (request.getRequestURI().startsWith(SHARE)) {
      share(request, response, chain);
      return;
    }
    boolean atShop = request.getRequestURI().startsWith(SHOP);
    boolean atBill = request.getRequestURI().startsWith(BILL);
    if (!atShop && !atBill) {
      errors.resolveException(request, response, null, BusinessException.notFound());
      return;
    }
    var code = code(request, atShop ? "X-Shop-Code" : "X-Bill-Code");
    var key = request.getHeader("X-Guest-Key");
    if (code == null || key == null || !DEVICE_KEY.matcher(key).matches()) {
      refuse(request, response);
      return;
    }
    if (atBill && !limits.allowBill(code, response)) {
      return;
    }
    var phone = sha256(key);
    if (MAPS.contains(request.getRequestURI())
        && !limits.allowMaps(request.getRemoteAddr(), phone, code.tenantId(), response)) {
      return;
    }
    try {
      TenantContext.callAs(
          code.tenantId(),
          dayClosesAt(code.tenantId()),
          () -> {
            if (!tenants.isOpenToGuests(code.tenantId())) {
              refuse(request, response);
            } else if (PlanLock.blocksGuest(request)
                && PlanLock.isReadOnly(tenants.findPlanEndsOn(code.tenantId()))) {
              errors.resolveException(request, response, null, BusinessException.shopPaused());
            } else if (limits.allowGuests(code.tenantId(), response)) {
              request.setAttribute(GUEST, new Guest(code.secret(), phone));
              chain.doFilter(request, response);
            }
            return null;
          });
    } catch (ServletException | IOException | RuntimeException e) {
      throw e;
    } catch (Exception e) {
      throw new ServletException(e);
    }
  }

  /** Không mở được thì đưa sang trang đặt hàng, ở đó có câu báo cho người đọc. */
  private void share(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    var text = request.getRequestURI().substring(SHARE.length());
    var code = PublicCode.parse(text).orElse(null);
    if (code == null) {
      response.setStatus(HttpServletResponse.SC_FOUND);
      response.setHeader("Location", "/");
      return;
    }
    try {
      TenantContext.callAs(
          code.tenantId(),
          dayClosesAt(code.tenantId()),
          () -> {
            if (!tenants.isOpenToGuests(code.tenantId())) {
              response.setStatus(HttpServletResponse.SC_FOUND);
              response.setHeader("Location", "/#shop=" + code.text());
            } else if (limits.allowGuests(code.tenantId(), response)) {
              request.setAttribute(GUEST, new Guest(code.secret(), NO_DEVICE));
              chain.doFilter(request, response);
            }
            return null;
          });
    } catch (ServletException | IOException | RuntimeException e) {
      throw e;
    } catch (Exception e) {
      throw new ServletException(e);
    }
  }

  private int dayClosesAt(UUID tenantId) {
    return TenantContext.<Optional<Integer>, RuntimeException>callAs(
            tenantId, () -> tenants.findDayClosesAt(tenantId))
        .orElse(TenantContext.DAY_CLOSES_AT_STANDARD);
  }

  private void refuse(HttpServletRequest request, HttpServletResponse response) {
    var path = request.getRequestURI();
    errors.resolveException(
        request,
        response,
        null,
        path.startsWith(SHOP)
            ? BusinessException.unknownShopCode()
            : BusinessException.unknownBillCode());
  }

  private static @Nullable PublicCode code(HttpServletRequest request, String header) {
    var text = request.getHeader(header);
    return text == null ? null : PublicCode.parse(text).orElse(null);
  }

  private static String sha256(String text) {
    try {
      var digest = MessageDigest.getInstance("SHA-256");
      return HexFormat.of().formatHex(digest.digest(text.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e); // JDK nào cũng có SHA-256
    }
  }
}
