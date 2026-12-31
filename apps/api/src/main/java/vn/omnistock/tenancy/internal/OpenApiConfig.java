package vn.omnistock.tenancy.internal;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Guest;

/**
 * Tài liệu API, tắt theo mặc định. Dùng chuỗi lọc riêng chỉ khớp đường dẫn tài liệu, nên bật hay
 * tắt cũng không đổi luật bảo vệ API trong {@link SecurityConfig}.
 */
@Configuration(proxyBeanMethods = false)
@ConditionalOnBooleanProperty("springdoc.api-docs.enabled")
class OpenApiConfig {
  static {
    // Hệ thống tự điền các tham số này từ token, header và database.
    SpringDocUtils.getConfig()
        .addRequestWrapperToIgnore(CurrentUser.class, Guest.class, Identity.class);
  }

  @Bean
  @Order(0)
  SecurityFilterChain apiDocsSecurity(HttpSecurity http) throws Exception {
    return http.securityMatcher("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html")
        .authorizeHttpRequests(requests -> requests.anyRequest().permitAll())
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .build();
  }

  @Bean
  OpenAPI openApi() {
    var token =
        new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT");
    var tenant =
        new SecurityScheme()
            .type(SecurityScheme.Type.APIKEY)
            .in(SecurityScheme.In.HEADER)
            .name(TenantAccessFilter.TENANT_HEADER)
            .description("Cửa hàng đang chọn. Bỏ trống với /platform, /me và nhận lời mời.");
    return new OpenAPI()
        .info(new Info().title("Omnistock API").version("v1"))
        .components(
            new Components()
                .addSecuritySchemes("token", token)
                .addSecuritySchemes("tenant", tenant))
        .addSecurityItem(new SecurityRequirement().addList("token").addList("tenant"));
  }
}
