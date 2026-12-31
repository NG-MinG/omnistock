package vn.omnistock.tenancy.internal;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.filter.OncePerRequestFilter;
import vn.omnistock.tenancy.PublicCode;

/**
 * Chặn một tài khoản hay một quán gọi dồn dập làm chậm mọi quán khác. Đứng trước khi chạm database.
 * Khách quét QR được đếm ở {@link GuestAccessFilter}; người chưa đăng nhập khác do Traefik giới
 * hạn.
 */
@Slf4j
@RequiredArgsConstructor
class RequestLimitFilter extends OncePerRequestFilter {
  private static final String BODY =
      """
      {"status":429,"title":"Too Many Requests","code":"TOO_MANY_REQUESTS",\
      "detail":"Gửi quá nhiều yêu cầu, hãy chờ một phút rồi thử lại"}\
      """;

  private final RequestLimits limits;
  private final LimitProperties properties;

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (SecurityContextHolder.getContext().getAuthentication()
        instanceof JwtAuthenticationToken authentication) {
      var user = authentication.getName();
      // Đoán mã mời là việc duy nhất dò được mà không cần thuộc quán nào.
      boolean accepting = request.getRequestURI().equals("/api/v1/invitations/accept");
      if (!limits.allow("user:" + user, properties.userPerMinute())
          || (accepting && !limits.allow("accept:" + user, properties.acceptPerMinute()))) {
        refuse(response, "người", user);
        return;
      }
    }
    chain.doFilter(request, response);
  }

  /** Gọi sau khi đã biết người này thuộc quán, để người ngoài không dùng hết phần của quán. */
  boolean allowTenant(UUID tenantId, HttpServletResponse response) throws IOException {
    if (limits.allow("tenant:" + tenantId, properties.tenantPerMinute())) {
      return true;
    }
    refuse(response, "quán", tenantId);
    return false;
  }

  boolean allowAddress(String address, HttpServletResponse response) throws IOException {
    return allowGuest("address:" + address, properties.addressPerMinute(), "chưa rõ", response);
  }

  boolean allowPhotos(String address, HttpServletResponse response) throws IOException {
    return allowGuest("photos:" + address, properties.photosPerMinute(), "chưa rõ", response);
  }

  boolean allowPilotRequest(String address, HttpServletResponse response) throws IOException {
    if (limits.allow("pilot:" + address, properties.pilotPerMinute())) {
      return true;
    }
    refuse(response, "người gửi", "đăng ký thí điểm");
    return false;
  }

  boolean allowTable(PublicCode code, HttpServletResponse response) throws IOException {
    return allowGuest(
        "table:" + code.text(), properties.tablePerMinute(), code.tenantId(), response);
  }

  boolean allowBill(PublicCode code, HttpServletResponse response) throws IOException {
    return allowGuest("bill:" + code.text(), properties.billPerMinute(), code.tenantId(), response);
  }

  /** {@code phone} là băm của khóa điện thoại. */
  boolean allowMaps(String address, String phone, UUID tenantId, HttpServletResponse response)
      throws IOException {
    return allowGuest("map:" + address, properties.mapAddressPerMinute(), tenantId, response)
        && allowGuest("map-phone:" + phone, properties.mapPerMinute(), tenantId, response);
  }

  boolean allowGuests(UUID tenantId, HttpServletResponse response) throws IOException {
    return allowGuest("guests:" + tenantId, properties.guestsPerMinute(), tenantId, response);
  }

  private boolean allowGuest(String key, int perMinute, Object tenant, HttpServletResponse response)
      throws IOException {
    if (limits.allow(key, perMinute)) {
      return true;
    }
    refuse(response, "khách của quán", tenant); // không ghi mã bàn hay địa chỉ vào log
    return false;
  }

  private void refuse(HttpServletResponse response, String who, Object id) throws IOException {
    log.warn("Quá giới hạn yêu cầu: {} {}", who, id);
    response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
    response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(limits.secondsLeft()));
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setCharacterEncoding(StandardCharsets.UTF_8);
    response.getWriter().write(BODY);
  }
}
