package vn.omnistock.appointment.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapKeyColumn;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerRate;
import vn.omnistock.appointment.internal.AppointmentViews.WorkerView;
import vn.omnistock.tenancy.VersionedEntity;

/** Thợ, kỹ thuật viên: chỉ là một cái tên để xếp lịch, không phải tài khoản. */
@Entity
@DynamicUpdate // database chỉ cho sửa một số cột
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ServiceWorker extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private String name;
  private boolean active;

  /** Phần trăm tiền dịch vụ trả cho người làm. */
  private int commissionPercent;

  /** Mức riêng theo dịch vụ, đứng trước mức chung. */
  @ElementCollection
  @CollectionTable(name = "worker_rate", joinColumns = @JoinColumn(name = "worker_id"))
  @MapKeyColumn(name = "item_id")
  @Column(name = "percent")
  @Getter(AccessLevel.NONE)
  private Map<UUID, Integer> rates = new HashMap<>();

  /** Thứ nghỉ hằng tuần: 1 là thứ Hai, 7 là Chủ nhật. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<Integer> weeklyOff = List.of();

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<LocalDate> daysOff = List.of();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  ServiceWorker(UUID id, UUID storeId) {
    this.id = id;
    this.storeId = storeId;
  }

  /** {@code wanted} đã điền đủ mọi phần. */
  void apply(WorkerView wanted) {
    name = wanted.name();
    active = wanted.active();
    commissionPercent = wanted.usualPercent();
    weeklyOff = wanted.weekly();
    daysOff = wanted.days();
    var next =
        wanted.ownRates().stream()
            .collect(Collectors.toMap(WorkerRate::itemId, WorkerRate::percent));
    rates.keySet().retainAll(next.keySet());
    rates.putAll(next);
  }

  Map<UUID, Integer> rates() {
    return Map.copyOf(rates);
  }

  boolean offOn(LocalDate day) {
    return weeklyOff.contains(day.getDayOfWeek().getValue()) || daysOff.contains(day);
  }

  WorkerView view() {
    return new WorkerView(
        id,
        name,
        active,
        commissionPercent,
        rates.entrySet().stream()
            .map(e -> new WorkerRate(e.getKey(), e.getValue()))
            .sorted(Comparator.comparing(WorkerRate::itemId))
            .toList(),
        List.copyOf(weeklyOff),
        List.copyOf(daysOff),
        version());
  }
}
