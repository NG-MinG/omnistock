package vn.omnistock.tenancy.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.TenantContext;

/** Quyền và tenant ở tầng web. Cách ly trong database nằm ở TenantIsolationIT. */
@WebMvcTest(StoreController.class)
@Import({SecurityConfig.class, StoreService.class, PlanLimits.class})
class StoreApiTest {
  static final UUID TENANT = UUID.randomUUID();
  static final UUID STORE_1 = UUID.randomUUID();
  static final UUID STORE_2 = UUID.randomUUID();

  @Autowired MockMvc mvc;
  @MockitoBean StoreRepository stores;
  @MockitoBean MembershipRepository memberships;
  @MockitoBean TenantRepository tenants;
  @MockitoBean InvitationRepository invitations;
  @MockitoBean SupportAccess support;
  @MockitoBean AuditLog audit;
  @MockitoBean JwtDecoder jwtDecoder;

  /** Token chỉ có danh tính; vai trò và cửa hàng đến từ database (ở đây là mock). */
  RequestPostProcessor user(Role role, UUID... storeIds) {
    var id = UUID.randomUUID();
    var known = new CurrentUser(id, TENANT, role, Set.of(storeIds));
    when(memberships.findVisitor(TENANT, id, Set.of(Tenant.Kind.SHOP)))
        .thenReturn(Optional.of(new MembershipRepository.Visitor(known, null, 4)));
    var token = jwt().jwt(t -> t.subject(id.toString()).claim("amr", List.of("otp")));
    return request -> {
      if (request.getHeader("X-Tenant-ID") == null) {
        request.addHeader("X-Tenant-ID", TENANT.toString());
      }
      return token.postProcessRequest(request);
    };
  }

  @Test
  void rejectsAnonymous() throws Exception {
    mvc.perform(get("/api/v1/stores")).andExpect(status().isUnauthorized());
  }

  @Test
  void rejectsMissingMalformedOrForeignTenant() throws Exception {
    var stranger = jwt().jwt(t -> t.subject(UUID.randomUUID().toString()));
    mvc.perform(get("/api/v1/stores").with(stranger)).andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/stores").header("X-Tenant-ID", "x").with(stranger))
        .andExpect(status().isForbidden());
    mvc.perform(get("/api/v1/stores").header("X-Tenant-ID", TENANT).with(stranger))
        .andExpect(status().isForbidden());
    mvc.perform(
            get("/api/v1/stores").header("X-Tenant-ID", UUID.randomUUID()).with(user(Role.OWNER)))
        .andExpect(status().isForbidden());
    verifyNoInteractions(stores);
  }

  @Test
  void rolesInTheTokenGiveNoPowerInsideATenant() throws Exception {
    mvc.perform(
            get("/api/v1/stores")
                .header("X-Tenant-ID", TENANT)
                .with(
                    jwt()
                        .jwt(t -> t.subject(UUID.randomUUID().toString()))
                        .authorities(
                            new SimpleGrantedAuthority("ROLE_OWNER"),
                            new SimpleGrantedAuthority("ROLE_PLATFORM_OPERATOR"))))
        .andExpect(status().isForbidden());
  }

  @Test
  void runsInsideTheSelectedTenant() throws Exception {
    var seen = new AtomicReference<Optional<UUID>>();
    when(stores.findAllByOrderByNameAscIdAsc())
        .thenAnswer(call -> {
          seen.set(TenantContext.current());
          return List.of();
        });
    mvc.perform(get("/api/v1/stores").with(user(Role.OWNER))).andExpect(status().isOk());
    assertThat(seen.get()).contains(TENANT);
  }

  @Test
  void staffOnlySeeAssignedStores() throws Exception {
    when(stores.findAllByOrderByNameAscIdAsc())
        .thenReturn(List.of(new Store(STORE_1, "Quán 1"), new Store(STORE_2, "Quán 2")));
    mvc.perform(get("/api/v1/stores").with(user(Role.CASHIER, STORE_1)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.length()").value(1))
        .andExpect(jsonPath("$[0].name").value("Quán 1"));
    mvc.perform(get("/api/v1/stores/{id}", STORE_2).with(user(Role.CASHIER, STORE_1)))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.code").value("NOT_FOUND"));
    verify(stores, never()).findById(STORE_2);
  }

  @Test
  void onlyOwnerCanSave() throws Exception {
    mvc.perform(save("Quán 1").with(user(Role.MANAGER, STORE_1))).andExpect(status().isForbidden());
    verifyNoInteractions(stores, audit);
  }

  @Test
  void createsOnceAndAuditsOnlyRealChanges() throws Exception {
    when(stores.findById(STORE_1))
        .thenReturn(Optional.empty())
        .thenReturn(Optional.of(new Store(STORE_1, "Quán 1")));

    mvc.perform(save("Quán 1").with(user(Role.OWNER))).andExpect(status().isCreated());
    mvc.perform(save("Quán 1").with(user(Role.OWNER))).andExpect(status().isOk());
    verify(audit).record(any(), eq("STORE_CREATED"), any());
    verify(stores).save(any());
    verify(audit, never()).record(any(), eq("STORE_RENAMED"), any());

    mvc.perform(save("Tên mới").with(user(Role.OWNER))).andExpect(status().isOk());
    verify(audit).record(any(), eq("STORE_RENAMED"), any());
  }

  @Test
  void apiDocsAreOffByDefault() throws Exception {
    mvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized());
    mvc.perform(get("/v3/api-docs").with(user(Role.OWNER))).andExpect(status().isNotFound());
  }

  @Test
  void rejectsBlankName() throws Exception {
    mvc.perform(save("  ").with(user(Role.OWNER)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.errors[0].field").value("name"));
    mvc.perform(save("\"").with(user(Role.OWNER)))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("MALFORMED_REQUEST"));
    verifyNoInteractions(stores);
  }

  private static org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder save(
      String name) {
    return put("/api/v1/stores/{id}", STORE_1)
        .contentType(MediaType.APPLICATION_JSON)
        .content("{\"name\":\"" + name + "\"}");
  }
}
