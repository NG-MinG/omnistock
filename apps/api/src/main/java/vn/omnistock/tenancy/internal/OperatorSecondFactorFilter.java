package vn.omnistock.tenancy.internal;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import vn.omnistock.error.BusinessException;

/** Vai trò vận hành đã được kiểm ở {@link SecurityConfig}; ở đây đòi thêm lớp thứ hai. */
@RequiredArgsConstructor
class OperatorSecondFactorFilter extends OncePerRequestFilter {
  /** Dùng chung với luật vai trò, để đường dẫn viết kiểu %70latform không lọt qua một trong hai. */
  static final RequestMatcher PLATFORM =
      PathPatternRequestMatcher.withDefaults().matcher("/api/v1/platform/**");

  private final HandlerExceptionResolver errors;

  @Override
  protected boolean shouldNotFilter(HttpServletRequest request) {
    return !PLATFORM.matches(request);
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    if (SecurityContextHolder.getContext().getAuthentication() instanceof JwtAuthenticationToken jwt
        && Identity.from(jwt.getToken()).secondFactor()) {
      chain.doFilter(request, response);
    } else {
      errors.resolveException(request, response, null, BusinessException.secondFactorRequired());
    }
  }
}
