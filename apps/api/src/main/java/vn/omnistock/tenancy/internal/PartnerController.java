package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

/** Cổng đại lý. {@link TenantAccessFilter} chỉ cho người của đại lý tới đây. */
@RestController
@RequestMapping("/api/v1/partner")
@RequiredArgsConstructor
class PartnerController {
  record PartnerNoteRequest(
      @NotBlank @Size(max = 1000) String text, @Nullable LocalDate followUpOn) {}

  private final PartnerShops shops;
  private final PartnerNotes notes;
  private final ShopTemplates templates;

  @GetMapping("/shops")
  List<PartnerShops.PartnerShop> listPartnerShops(
      CurrentUser user, @RequestParam(defaultValue = "") @Size(max = 200) String q) {
    return shops.list(user, q);
  }

  /** {@code templateId} trống là cửa hàng trắng. Chỉ có tác dụng lúc cửa hàng được tạo. */
  @PutMapping("/shops/{id}")
  ResponseEntity<InvitationService.Issued> openPartnerShop(
      CurrentUser user,
      @PathVariable UUID id,
      @RequestParam(required = false) @Nullable UUID templateId,
      @Valid @RequestBody PeopleController.TenantRequest request) {
    var result = shops.open(user, request.shop(id), templateId);
    return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(result.ownerInvitation());
  }

  @PutMapping("/shops/{id}/owner-invitation")
  InvitationService.Issued invitePartnerShopOwner(
      CurrentUser user,
      @PathVariable UUID id,
      @Valid @RequestBody PeopleController.OwnerRequest request) {
    return shops.inviteOwner(user, id, request.ownerEmail());
  }

  @GetMapping("/shops/{id}/notes")
  List<PartnerNotes.PartnerNoteView> listPartnerNotes(CurrentUser user, @PathVariable UUID id) {
    return notes.list(user, id);
  }

  @PutMapping("/shops/{id}/notes/{noteId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPartnerNote(
      CurrentUser user,
      @PathVariable UUID id,
      @PathVariable UUID noteId,
      @Valid @RequestBody PartnerNoteRequest request) {
    notes.add(user, id, noteId, request.text(), request.followUpOn());
  }

  @GetMapping("/templates")
  List<ShopTemplate.TemplateView> listShopTemplates(CurrentUser user) {
    return templates.list(user);
  }

  @PutMapping("/templates/{id}")
  ShopTemplate.TemplateView putShopTemplate(
      CurrentUser user,
      @PathVariable UUID id,
      @Valid @RequestBody ShopTemplate.TemplateView request) {
    return templates.save(user, id, request);
  }
}
