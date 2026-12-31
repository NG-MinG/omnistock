package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;

/** Quy tắc: docs/specs/PAR-4, 9 và 10. */
@Service
@RequiredArgsConstructor
class PartnerNotes {
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  record PartnerNoteView(
      UUID id, String text, @Nullable LocalDate followUpOn, String writtenBy, Instant writtenAt) {}

  private final PartnerNoteRepository notes;
  private final TenantRepository tenants;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<PartnerNoteView> list(CurrentUser user, UUID shopId) {
    requireMine(user, shopId);
    var found = notes.findTop100ByShopIdOrderByWrittenAtDescIdAsc(shopId);
    var names = staff.displayNames(found.stream().map(PartnerNote::writtenBy).distinct().toList());
    return found.stream()
        .map(n ->
            new PartnerNoteView(
                n.id(),
                n.body(),
                n.followUpOn(),
                names.getOrDefault(n.writtenBy(), ""),
                n.writtenAt()))
        .toList();
  }

  /** Gửi lại cùng mã thì giữ dòng đã có. */
  @Transactional
  public void add(
      CurrentUser user, UUID shopId, UUID id, String text, @Nullable LocalDate followUpOn) {
    requireMine(user, shopId);
    if (notes.existsById(id)) {
      return;
    }
    if (followUpOn != null && followUpOn.isBefore(LocalDate.now(VIETNAM))) {
      throw BusinessException.conflict("FOLLOW_UP_PAST", "Ngày hẹn phải từ hôm nay trở đi");
    }
    notes.saveAndFlush(new PartnerNote(id, shopId, text.strip(), followUpOn, user.userId()));
    audit.record(user.userId(), "PARTNER_NOTE_ADDED", Map.of("shop", shopId, "note", id));
  }

  private void requireMine(CurrentUser user, UUID shopId) {
    user.require(Role.OWNER);
    if (!tenants.existsByIdAndPartnerId(shopId, user.tenantId())) {
      throw BusinessException.notFound();
    }
  }
}
