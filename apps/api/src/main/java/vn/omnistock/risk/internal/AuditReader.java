package vn.omnistock.risk.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Chủ cửa hàng đọc nhật ký (docs/specs/RSK-4). Ở đây chứ không ở module audit, vì cần hỏi tenancy
 * tên người và tên cửa hàng, mà tenancy đã dùng audit.
 */
@Service
@RequiredArgsConstructor
class AuditReader {
  static final int PAGE = 50;

  /** Bằng khoảng dài nhất của lịch chọn ngày trên web. */
  static final int LONGEST = 93;

  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  record AuditEntry(
      long seq,
      Instant at,
      /* Trống: người ngoài cửa hàng, như Omnistock hay đại lý. */ @Nullable String actorName,
      AuditAction action,
      @Nullable String subject,
      @Nullable String storeName,
      @Nullable EntryOrder order,
      List<AuditDetails.Change> changes) {}

  /** Để mở đơn. Không kèm tên đơn, vì tên đơn mang đi có thể là tên khách. */
  record EntryOrder(UUID id, UUID storeId) {}

  /** {@code next} trống là đã hết. */
  record AuditPage(List<AuditEntry> entries, @Nullable Long next) {}

  record Filter(LocalDate from, LocalDate to, @Nullable UUID actor, @Nullable AuditGroup group) {}

  private record Row(AuditLog.Entry entry, JsonNode payload) {}

  private final AuditLog audit;
  private final StaffDirectory staff;
  private final StoreDirectory stores;
  private final Orders orders;
  private final JsonMapper json;

  @Transactional(readOnly = true)
  public AuditPage read(CurrentUser user, Filter filter, @Nullable Long before) {
    user.require(Role.OWNER);
    var days = ChronoUnit.DAYS.between(filter.from(), filter.to()) + 1;
    if (days < 1 || days > LONGEST) {
      throw BusinessException.invalid(
          "BAD_PERIOD", "Chọn khoảng ngày từ 1 tới " + LONGEST + " ngày");
    }
    var wanted =
        new AuditLog.Wanted(
            filter.from().atStartOfDay(VIETNAM).toInstant(),
            filter.to().plusDays(1).atStartOfDay(VIETNAM).toInstant(),
            filter.actor(),
            filter.group() == null ? null : AuditAction.namesIn(filter.group()));
    var found = audit.read(wanted, before, PAGE + 1);
    var rows = found.stream().limit(PAGE).map(e -> new Row(e, json.readTree(e.payload()))).toList();
    var people =
        rows.stream()
            .flatMap(r ->
                Stream.concat(
                    Stream.ofNullable(r.entry().actorId()), AuditDetails.people(r.payload())))
            .filter(Objects::nonNull)
            .collect(Collectors.toSet());
    var names = new AuditDetails.Names(staff.displayNames(people), stores.names());
    var sold =
        orders.stores(
            rows.stream()
                .map(r -> AuditDetails.id(r.payload().path("orderId")))
                .filter(Objects::nonNull)
                .collect(Collectors.toSet()));
    return new AuditPage(
        rows.stream().map(r -> view(r, names, sold)).toList(),
        found.size() > PAGE ? rows.getLast().entry().seq() : null);
  }

  private static AuditEntry view(Row row, AuditDetails.Names names, Map<UUID, UUID> sold) {
    var entry = row.entry();
    var action = AuditAction.of(entry.action());
    var details = new AuditDetails(action, row.payload(), names);
    var actor = entry.actorId();
    var order = details.orderId();
    var store = order == null ? null : sold.get(order);
    var storeName = details.storeName();
    return new AuditEntry(
        entry.seq(),
        entry.at(),
        actor == null ? null : names.people().get(actor),
        action,
        details.subject(),
        storeName == null && store != null ? names.stores().get(store) : storeName,
        order == null || store == null ? null : new EntryOrder(order, store),
        details.changes());
  }
}
