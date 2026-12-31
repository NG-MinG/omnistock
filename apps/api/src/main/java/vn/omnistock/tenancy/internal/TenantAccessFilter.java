package vn.omnistock.tenancy.internal;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;

/**
 * Header X-Tenant-ID chỉ là LỰA CHỌN cửa hàng. Request chỉ đi tiếp khi database xác nhận người
 * trong token đang là nhân viên còn hiệu lực của cửa hàng đó. Cửa hàng không tồn tại và cửa hàng
 * không thuộc về trả lời như nhau. Chủ cửa hàng còn phải đã qua lớp thứ hai (TEN-1 AC8).
 */
@RequiredArgsConstructor
class TenantAccessFilter extends OncePerRequestFilter {
  static final String TENANT_HEADER = "X-Tenant-ID";
  static final String CURRENT_USER = CurrentUser.class.getName();

  private static final PathPatternRequestMatcher.Builder PATHS =
      PathPatternRequestMatcher.withDefaults();

  /** So khớp sau khi giải mã, để đường dẫn viết kiểu %70artner không lọt sang nhóm khác. */
  private static final RequestMatcher PARTNER_ONLY = PATHS.matcher("/api/v1/partner/**");

  private static final RequestMatcher SHARED =
      new OrRequestMatcher(
          PATHS.matcher("/api/v1/contact"),
          PATHS.matcher("/api/v1/members/**"),
          PATHS.matcher("/api/v1/invitations/**"));

  private final MembershipRepository memberships;
  private final TenantRepository tenants;
  private final SupportAccess support;
  private final RequestLimitFilter limits;
  private final HandlerExceptionResolver errors;

  /** Các đường dẫn không thuộc cửa hàng nào. Mọi đường dẫn khác mặc định đều cần cửa hàng. */
  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    var path = request.getRequestURI();
    return path.startsWith("/actuator/")
        || path.startsWith("/api/v1/platform/")
        || path.startsWith("/api/v1/me/")
        || path.startsWith(GuestAccessFilter.PUBLIC_PATH)
        || path.equals("/api/v1/invitations/accept");
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (!(SecurityContextHolder.getContext().getAuthentication()
        instanceof JwtAuthenticationToken authentication)) {
      throw new AccessDeniedException("Cần đăng nhập");
    }
    var identity = Identity.from(authentication.getToken());
    var tenantId = selectedTenant(request);
    var kinds = kindsFor(request);
    var found = visitor(tenantId, identity, kinds);
    // Cửa hàng tập huấn: vẫn phải đang làm ở cửa hàng thật, và theo gói của cửa hàng thật (TEN-5
    // AC8).
    var realShop = found.map(MembershipRepository.Visitor::trainingOf).orElse(tenantId);
    var member =
        found
            .filter(
                v -> realShop.equals(tenantId) || visitor(realShop, identity, kinds).isPresent())
            .map(MembershipRepository.Visitor::user);
    boolean planLocked =
        member.isPresent()
            && PlanLock.blocksStaff(request)
            && PlanLock.isReadOnly(
                TenantContext.<Optional<LocalDate>, RuntimeException>callAs(
                    realShop, () -> tenants.findPlanEndsOn(realShop)));
    // Hỏi ngoài phạm vi cửa hàng, vì phải tìm người này ở đại lý trước.
    var visit =
        member.isEmpty() && kinds.contains(Tenant.Kind.SHOP)
            ? support.find(tenantId, identity)
            : Optional.<SupportAccess.Visit>empty();
    try {
      TenantContext.callAs(
          tenantId,
          found
              .map(MembershipRepository.Visitor::dayClosesAt)
              .orElse(TenantContext.DAY_CLOSES_AT_STANDARD),
          () -> {
            var user = member.orElse(null);
            if (visit.isPresent()) {
              letIn(visit.get(), identity, request, response, chain);
            } else if (user == null) {
              // Chỉ người của cửa hàng mới được biết cửa hàng đang bị khóa (TEN-5 AC2).
              if (!memberships.isShutOutBySuspension(tenantId, identity.userId())) {
                throw new AccessDeniedException("Không có quyền ở cửa hàng này");
              }
              errors.resolveException(request, response, null, BusinessException.tenantSuspended());
            } else if (user.role() == Role.OWNER && !identity.secondFactor()) {
              errors.resolveException(
                  request, response, null, BusinessException.secondFactorRequired());
            } else if (planLocked) {
              errors.resolveException(request, response, null, BusinessException.planExpired());
            } else if (limits.allowTenant(tenantId, response)) {
              request.setAttribute(CURRENT_USER, user);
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

  /** Đại lý được chủ cửa hàng cho vào xem (docs/specs/PAR-2). Ngoài danh sách thì như người lạ. */
  private void letIn(
      SupportAccess.Visit visit,
      Identity identity,
      HttpServletRequest request,
      HttpServletResponse response,
      FilterChain chain)
      throws ServletException, IOException {
    var section = SupportAccess.sectionOf(request);
    if (!identity.secondFactor()) {
      errors.resolveException(request, response, null, BusinessException.secondFactorRequired());
    } else if (!PlanLock.isRead(request)) {
      errors.resolveException(request, response, null, BusinessException.supportViewOnly());
    } else if (section.isEmpty()) {
      throw new AccessDeniedException("Ngoài phần được xem để hỗ trợ");
    } else if (limits.allowTenant(visit.user().tenantId(), response)) {
      support.recordView(visit, identity, section.get());
      request.setAttribute(CURRENT_USER, visit.user());
      chain.doFilter(request, response);
    }
  }

  private Optional<MembershipRepository.Visitor> visitor(
      UUID tenantId, Identity identity, Set<Tenant.Kind> kinds) {
    return TenantContext.<Optional<MembershipRepository.Visitor>, RuntimeException>callAs(
        tenantId, () -> memberships.findVisitor(tenantId, identity.userId(), kinds));
  }

  /** Đại lý không có đường nào vào API của cửa hàng, và ngược lại (docs/adr/0011). */
  private static Set<Tenant.Kind> kindsFor(HttpServletRequest request) {
    if (SHARED.matches(request)) {
      return EnumSet.allOf(Tenant.Kind.class);
    }
    return EnumSet.of(PARTNER_ONLY.matches(request) ? Tenant.Kind.PARTNER : Tenant.Kind.SHOP);
  }

  private static UUID selectedTenant(HttpServletRequest request) {
    try {
      return UUID.fromString(request.getHeader(TENANT_HEADER));
    } catch (IllegalArgumentException | NullPointerException e) {
      throw new AccessDeniedException("Chưa chọn cửa hàng", e);
    }
  }
}
