package vn.omnistock.promotion.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.ordering.OrderBenefits.VoucherTerms;
import vn.omnistock.tenancy.VersionedEntity;

/** Điều khoản không sửa được sau khi tạo; chỉ dừng hẳn. */
@Entity
@DynamicUpdate // database chỉ cho ghi lúc dừng
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Voucher extends VersionedEntity {
  /**
   * @param amount số tiền giảm, hoặc nhiều nhất bấy nhiêu nếu giảm theo {@code percent}
   * @param minSubtotal đơn tối thiểu, tính sau mặt hàng tặng
   * @param endsOn ngày cuối còn dùng được
   * @param storeIds rỗng: mọi cửa hàng
   * @param from trống cùng {@code to}: cả ngày; {@code to} sớm hơn là qua đêm
   * @param days 1 là thứ Hai
   * @param itemIds chỉ giảm trên các mặt hàng này và các nhóm sau; cả hai rỗng: mọi mặt hàng
   * @param categoryIds cả nhóm, gồm mặt hàng thêm sau khi tạo voucher
   * @param channels rỗng: mọi kênh nhận voucher
   */
  record VoucherSpec(
      String code,
      String name,
      @Nullable Integer percent,
      long amount,
      long minSubtotal,
      LocalDate startsOn,
      LocalDate endsOn,
      int maxUses,
      boolean oncePerCustomer,
      List<UUID> storeIds,
      @Nullable String from,
      @Nullable String to,
      List<Integer> days,
      List<UUID> itemIds,
      List<UUID> categoryIds,
      List<SalesChannel> channels) {}

  @Id private UUID id;
  private String code;
  private String name;
  private @Nullable Integer percent;
  private long amount;
  private long minSubtotal;
  private LocalDate startsOn;
  private LocalDate endsOn;
  private int maxUses;
  private boolean oncePerCustomer;
  private @Nullable LocalTime fromTime;
  private @Nullable LocalTime toTime;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<Integer> days;

  @ElementCollection
  @CollectionTable(name = "voucher_store", joinColumns = @JoinColumn(name = "voucher_id"))
  @Column(name = "store_id")
  @Getter(AccessLevel.NONE)
  private Set<UUID> storeIds = new HashSet<>();

  @ElementCollection
  @CollectionTable(name = "voucher_item", joinColumns = @JoinColumn(name = "voucher_id"))
  @Column(name = "item_id")
  @Getter(AccessLevel.NONE)
  private Set<UUID> itemIds = new HashSet<>();

  @ElementCollection
  @CollectionTable(name = "voucher_category", joinColumns = @JoinColumn(name = "voucher_id"))
  @Column(name = "category_id")
  @Getter(AccessLevel.NONE)
  private Set<UUID> categoryIds = new HashSet<>();

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Getter(AccessLevel.NONE)
  private List<String> channels;

  private UUID createdBy;
  private Instant createdAt;
  private @Nullable UUID stoppedBy;
  private @Nullable Instant stoppedAt;

  Voucher(UUID id, VoucherSpec spec, UUID createdBy) {
    this.id = id;
    code = spec.code();
    name = spec.name();
    percent = spec.percent();
    amount = spec.amount();
    minSubtotal = spec.minSubtotal();
    startsOn = spec.startsOn();
    endsOn = spec.endsOn();
    maxUses = spec.maxUses();
    oncePerCustomer = spec.oncePerCustomer();
    storeIds.addAll(spec.storeIds());
    var from = spec.from();
    var to = spec.to();
    fromTime = from == null ? null : LocalTime.parse(from);
    toTime = to == null ? null : LocalTime.parse(to);
    days = spec.days();
    itemIds.addAll(spec.itemIds());
    categoryIds.addAll(spec.categoryIds());
    channels = spec.channels().stream().map(SalesChannel::name).toList();
    this.createdBy = createdBy;
    createdAt = Instant.now();
  }

  VoucherSpec spec() {
    return new VoucherSpec(
        code,
        name,
        percent,
        amount,
        minSubtotal,
        startsOn,
        endsOn,
        maxUses,
        oncePerCustomer,
        storeIds.stream().sorted().toList(),
        fromTime == null ? null : fromTime.toString(),
        toTime == null ? null : toTime.toString(),
        List.copyOf(days),
        itemIds.stream().sorted().toList(),
        categoryIds.stream().sorted().toList(),
        channels.stream().map(SalesChannel::valueOf).toList());
  }

  UseHours hours() {
    return new UseHours(fromTime, toTime, List.copyOf(days));
  }

  boolean usableAt(UUID storeId) {
    return storeIds.isEmpty() || storeIds.contains(storeId);
  }

  boolean usableOn(SalesChannel channel) {
    return channels.isEmpty() || channels.contains(channel.name());
  }

  /** Chỉ giảm một số mặt hàng. */
  boolean narrow() {
    return !itemIds.isEmpty() || !categoryIds.isEmpty();
  }

  Set<UUID> itemIds() {
    return Set.copyOf(itemIds);
  }

  Set<UUID> categoryIds() {
    return Set.copyOf(categoryIds);
  }

  /**
   * @param covered các mặt hàng được giảm lúc này; rỗng là cả bill
   */
  VoucherTerms terms(Set<UUID> covered) {
    return new VoucherTerms(code, percent, amount, minSubtotal, covered.stream().sorted().toList());
  }

  boolean stopped() {
    return stoppedAt != null;
  }

  void stop(UUID by) {
    stoppedBy = by;
    stoppedAt = Instant.now();
  }
}
