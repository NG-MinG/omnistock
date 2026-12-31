package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.ContactText;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Mở và khóa quán, lời mời, nhân viên. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PeopleController {
  // Không ký tự điều khiển hay đảo chiều chữ: tên này đứng ở chỗ quy trách nhiệm.
  private static final String PLAIN = "\\P{C}*";

  record TenantRequest(
      @NotBlank @Size(max = 200) String name,
      @NotNull @Pattern(regexp = ContactText.TAX_CODE) String taxCode,
      @NotBlank @Email @Size(max = 254) String ownerEmail,
      @NotBlank @Size(max = 200) String storeName,
      Tenant.@Nullable Trade trade,
      @Nullable BusinessLine line,
      @Valid @Nullable TenantContact contact) {
    @AssertTrue(message = BusinessLine.MISFIT)
    boolean isLineFitting() {
      return line == null || line.trade() == trade;
    }

    TenantRegistration.NewTenant shop(UUID id) {
      return new TenantRegistration.NewTenant(
          id,
          Tenant.Kind.SHOP,
          name,
          taxCode,
          ownerEmail,
          storeName,
          trade == null ? Tenant.Trade.FOOD : trade,
          line,
          contact,
          null);
    }
  }

  record PartnerRequest(
      @NotBlank @Size(max = 200) String name,
      @NotNull @Pattern(regexp = ContactText.TAX_CODE) String taxCode,
      @NotBlank @Email @Size(max = 254) String ownerEmail,
      @Valid @Nullable TenantContact contact) {}

  record OwnerRequest(@NotBlank @Email @Size(max = 254) String ownerEmail) {}

  record SuspensionRequest(@NotNull Boolean suspended, @NotBlank @Size(max = 500) String reason) {}

  record InviteRequest(
      @NotBlank @Email @Size(max = 254) String email,
      @Nullable @Size(max = 100) @Pattern(regexp = PLAIN) String name,
      @NotNull Role role,
      @Nullable UUID shopRoleId,
      @NotNull @Size(max = 500) Set<@NotNull UUID> storeIds) {}

  record Accepted(UUID tenantId) {}

  record AcceptRequest(@NotBlank @Size(max = 200) String code) {}

  record AccessRequest(
      @NotNull Role role,
      @Nullable UUID shopRoleId,
      @NotNull @Size(max = 500) Set<@NotNull UUID> storeIds) {}

  /** Tên trống nghĩa là bỏ tên, hiện lại theo email. */
  record NameRequest(@NotNull @Size(max = 100) @Pattern(regexp = PLAIN) String name) {}

  private final TenantRegistration registration;
  private final PlatformTenants platformTenants;
  private final InvitationService invitations;
  private final MemberService members;

  @PutMapping("/platform/tenants/{id}")
  ResponseEntity<InvitationService.Issued> registerTenant(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody TenantRequest r) {
    return registered(registration.register(operator.userId(), null, r.shop(id)));
  }

  @PutMapping("/platform/partners/{id}")
  ResponseEntity<InvitationService.Issued> registerPartner(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody PartnerRequest r) {
    var partner =
        new TenantRegistration.NewTenant(
            id,
            Tenant.Kind.PARTNER,
            r.name(),
            r.taxCode(),
            r.ownerEmail(),
            null,
            Tenant.Trade.FOOD,
            null,
            r.contact(),
            null);
    return registered(registration.register(operator.userId(), null, partner));
  }

  private static ResponseEntity<InvitationService.Issued> registered(
      TenantRegistration.Result result) {
    return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(result.ownerInvitation());
  }

  @PutMapping("/platform/tenants/{id}/owner-invitation")
  InvitationService.Issued inviteTenantOwner(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody OwnerRequest r) {
    return registration.inviteOwner(operator.userId(), null, id, r.ownerEmail());
  }

  @GetMapping("/platform/tenants")
  List<PlatformTenants.PlatformTenant> findTenants(
      Identity operator, @RequestParam(defaultValue = "") @Size(max = 200) String q) {
    return platformTenants.find(operator.userId(), q);
  }

  @PutMapping("/platform/tenants/{id}/suspension")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putSuspension(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody SuspensionRequest r) {
    platformTenants.setSuspended(operator.userId(), id, r.suspended(), r.reason());
  }

  @GetMapping("/me/tenants")
  List<MyTenant> listMyTenants(Identity me) {
    return members.tenantsOf(me);
  }

  @PostMapping("/invitations/accept")
  Accepted acceptInvitation(Identity me, @Valid @RequestBody AcceptRequest request) {
    return new Accepted(invitations.accept(me, request.code()));
  }

  @PostMapping("/invitations")
  @ResponseStatus(HttpStatus.CREATED)
  InvitationService.Issued inviteMember(
      CurrentUser user, @Valid @RequestBody InviteRequest request) {
    return invitations.invite(
        user,
        request.email(),
        request.name(),
        request.role(),
        request.shopRoleId(),
        request.storeIds());
  }

  @GetMapping("/invitations")
  List<PendingInvitation> listInvitations(CurrentUser user) {
    return invitations.pending(user);
  }

  @PostMapping("/invitations/{id}/renewal")
  InvitationService.Issued renewInvitation(CurrentUser user, @PathVariable UUID id) {
    return invitations.renew(user, id);
  }

  @PutMapping("/invitations/{id}/revocation")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putInvitationRevocation(CurrentUser user, @PathVariable UUID id) {
    invitations.revoke(user, id);
  }

  @GetMapping("/members")
  List<Member> listMembers(CurrentUser user) {
    return members.list(user);
  }

  @PutMapping("/members/{userId}/access")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void changeMemberAccess(
      CurrentUser user, @PathVariable UUID userId, @Valid @RequestBody AccessRequest request) {
    members.changeAccess(user, userId, request.role(), request.shopRoleId(), request.storeIds());
  }

  @PutMapping("/members/{userId}/name")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void renameMember(
      CurrentUser user, @PathVariable UUID userId, @Valid @RequestBody NameRequest request) {
    members.rename(user, userId, request.name());
  }

  @PutMapping("/members/{userId}/profile")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putMemberProfile(
      CurrentUser user, @PathVariable UUID userId, @Valid @RequestBody MemberProfile profile) {
    members.changeProfile(user, userId, profile);
  }

  @PostMapping("/members/{userId}/disable")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void disableMember(CurrentUser user, @PathVariable UUID userId) {
    members.disable(user, userId);
  }
}
