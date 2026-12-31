package vn.omnistock.tenancy.internal;

import java.util.List;
import org.jspecify.annotations.Nullable;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.MethodParameter;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.access.intercept.AuthorizationFilter;
import org.springframework.web.bind.support.WebDataBinderFactory;
import org.springframework.web.context.request.NativeWebRequest;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.method.support.ModelAndViewContainer;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Guest;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(LimitProperties.class)
class SecurityConfig implements WebMvcConfigurer {
  /** Vai trò duy nhất lấy từ token: người vận hành Omnistock, không thuộc cửa hàng nào. */
  static final String PLATFORM_OPERATOR = "PLATFORM_OPERATOR";

  @Bean
  SecurityFilterChain apiSecurity(
      HttpSecurity http,
      MembershipRepository memberships,
      TenantRepository tenants,
      SupportAccess support,
      LimitProperties limits,
      @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errors)
      throws Exception {
    var requestLimits =
        new RequestLimitFilter(new RequestLimits(System::currentTimeMillis), limits);
    return http.authorizeHttpRequests(requests ->
            requests
                .requestMatchers("/actuator/health/**")
                .permitAll()
                .requestMatchers(GuestAccessFilter.PUBLIC_PATH + "**")
                .permitAll()
                .requestMatchers(OperatorSecondFactorFilter.PLATFORM)
                .hasRole(PLATFORM_OPERATOR)
                .anyRequest()
                .authenticated())
        .oauth2ResourceServer(
            server -> server.jwt(jwt -> jwt.jwtAuthenticationConverter(roleConverter())))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        // Chỉ nhận Bearer token và mã công khai trong header, không dùng cookie nên không có rủi ro
        // CSRF.
        .csrf(AbstractHttpConfigurer::disable)
        .addFilterAfter(requestLimits, AuthorizationFilter.class)
        .addFilterAfter(
            new TenantAccessFilter(memberships, tenants, support, requestLimits, errors),
            RequestLimitFilter.class)
        .addFilterAfter(new OperatorSecondFactorFilter(errors), TenantAccessFilter.class)
        .addFilterAfter(
            new GuestAccessFilter(tenants, requestLimits, errors), TenantAccessFilter.class)
        .build();
  }

  private static JwtAuthenticationConverter roleConverter() {
    var authorities = new JwtGrantedAuthoritiesConverter();
    authorities.setAuthoritiesClaimName("roles");
    authorities.setAuthorityPrefix("ROLE_");
    var converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(authorities);
    return converter;
  }

  /** Cho phép controller nhận {@link CurrentUser}, {@link Guest} hoặc {@link Identity}. */
  @Override
  public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
    resolvers.add(
        new HandlerMethodArgumentResolver() {
          @Override
          public boolean supportsParameter(MethodParameter parameter) {
            return parameter.getParameterType() == CurrentUser.class
                || parameter.getParameterType() == Guest.class
                || parameter.getParameterType() == Identity.class;
          }

          @Override
          public Object resolveArgument(
              MethodParameter parameter,
              @Nullable ModelAndViewContainer container,
              NativeWebRequest request,
              @Nullable WebDataBinderFactory binderFactory) {
            Object value = null;
            if (parameter.getParameterType() == CurrentUser.class) {
              value =
                  request.getAttribute(
                      TenantAccessFilter.CURRENT_USER, RequestAttributes.SCOPE_REQUEST);
            } else if (parameter.getParameterType() == Guest.class) {
              value =
                  request.getAttribute(GuestAccessFilter.GUEST, RequestAttributes.SCOPE_REQUEST);
            } else if (request.getUserPrincipal() instanceof JwtAuthenticationToken jwt) {
              value = Identity.from(jwt.getToken());
            }
            if (value == null) {
              throw new AccessDeniedException("Không xác định được người dùng");
            }
            return value;
          }
        });
  }
}
