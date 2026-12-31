package vn.omnistock.ordering.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.catalog.MenuQuotes.QuotedPart;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Tên, giá, tùy chọn chụp lúc gọi. Database chỉ cho sửa số lượng và trạng thái, nên phải
 * {@code @DynamicUpdate} để câu lệnh không nhắc tới cột khác.
 */
@Entity
@DynamicUpdate
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OrderLine extends VersionedEntity {

  @Embeddable
  record ChosenOption(UUID optionId, String name, long price) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Getter(AccessLevel.PACKAGE)
  private UUID orderId;

  private UUID storeId;

  @Getter(AccessLevel.PACKAGE)
  private UUID roundId;

  @Getter(AccessLevel.PACKAGE)
  private int position;

  @Getter(AccessLevel.PACKAGE)
  private UUID itemId;

  @Getter(AccessLevel.PACKAGE)
  private String name;

  private long unitPrice;

  @Getter(AccessLevel.PACKAGE)
  private int quantity;

  /** Số cân, phần nghìn của {@code measure}. Có thì số lượng luôn là 1 (docs/specs/CAT-12). */
  private @Nullable Integer measured;

  @Enumerated(EnumType.STRING)
  private @Nullable Measure measure;

  /** Giá một kg lúc bán; {@code unitPrice} là tiền của cả lần cân. */
  private @Nullable Long rate;

  /** Mỗi phần rẻ hơn bao nhiêu nhờ giá nhóm khách. */
  private long groupSaved;

  private @Nullable String note;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private LineStatus status;

  /** Không có gì để trả về kho. */
  private boolean service;

  /** Chụp lúc bán. Trống: không ghi serial (docs/specs/INV-11). */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer warrantyMonths;

  /** Dòng báo giá mà chuyến này giao (docs/specs/ORD-9). */
  private @Nullable UUID quoteLineId;

  private Instant sentAt;
  private Instant updatedAt;

  /** Khoản tặng đang có hiệu lực. Dòng vẫn giữ giá; số giảm nằm ở đơn. */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID giftId;

  /** Giá kênh lúc nhập từ file sàn; {@code unitPrice} là giá sàn đã chốt (docs/specs/CHN-7). */
  private @Nullable Long channelListPrice;

  /** Tên các mặt hàng trong combo, chụp lúc gọi. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> parts;

  @ElementCollection
  @CollectionTable(name = "order_line_option", joinColumns = @JoinColumn(name = "line_id"))
  @OrderColumn(name = "position")
  private List<ChosenOption> options = new ArrayList<>();

  OrderLine(
      SalesOrder order,
      UUID roundId,
      int position,
      Quote quote,
      int quantity,
      @Nullable String note) {
    id = UUID.randomUUID();
    orderId = order.id();
    storeId = order.storeId();
    this.roundId = roundId;
    this.position = position;
    itemId = quote.itemId();
    name = quote.name();
    unitPrice = quote.unitPrice();
    this.quantity = quantity;
    this.note = note;
    service = quote.service();
    warrantyMonths = quote.warrantyMonths();
    var weighed = quote.weighed();
    if (weighed != null) {
      measured = weighed.measured();
      measure = weighed.measure();
      rate = weighed.rate();
    }
    var group = quote.groupPrice();
    groupSaved = group == null ? 0 : group.saved();
    status = LineStatus.READY;
    sentAt = Instant.now();
    updatedAt = sentAt;
    parts = quote.parts().stream().map(QuotedPart::label).toList();
    quote.options().forEach(o -> options.add(new ChosenOption(o.id(), o.name(), o.price())));
  }

  private OrderLine(OrderLine source, int quantity) {
    id = UUID.randomUUID();
    orderId = source.orderId;
    storeId = source.storeId;
    roundId = source.roundId;
    position = source.position;
    itemId = source.itemId;
    name = source.name;
    unitPrice = source.unitPrice;
    service = source.service;
    warrantyMonths = source.warrantyMonths;
    this.quantity = quantity;
    measured = source.measured;
    measure = source.measure;
    rate = source.rate;
    groupSaved = source.groupSaved;
    quoteLineId = source.quoteLineId;
    channelListPrice = source.channelListPrice;
    note = source.note;
    status = source.status;
    sentAt = source.sentAt;
    giftId = source.giftId;
    updatedAt = Instant.now();
    parts = List.copyOf(source.parts);
    options.addAll(source.options);
  }

  /** Dòng này còn đúng {@code keep} phần; phần còn lại thành dòng mới y hệt. */
  OrderLine splitOff(int keep) {
    var rest = new OrderLine(this, quantity - keep);
    quantity = keep;
    updatedAt = Instant.now();
    return rest;
  }

  void serve() {
    status = LineStatus.SERVED;
    updatedAt = Instant.now();
  }

  void gift(UUID discountId) {
    giftId = discountId;
    updatedAt = Instant.now();
  }

  /** Gọi trước khi lưu lần đầu. */
  void deliver(@Nullable UUID quoteLine) {
    quoteLineId = quoteLine;
  }

  /** Gọi trước khi lưu lần đầu. */
  void soldInsteadOf(long channelPrice) {
    channelListPrice = channelPrice;
  }

  void ungift() {
    giftId = null;
    updatedAt = Instant.now();
  }

  void cancel() {
    status = LineStatus.VOIDED;
    updatedAt = Instant.now();
  }

  boolean charged() {
    return status != LineStatus.VOIDED;
  }

  long amount() {
    return Math.multiplyExact(unitPrice, quantity);
  }

  OrderView.OrderLineView view(OrderView.@Nullable PendingCancel pendingCancel) {
    return new OrderView.OrderLineView(
        id,
        roundId,
        name,
        optionNames(),
        unitPrice,
        quantity,
        amount(),
        note,
        status,
        warrantyMonths,
        sentAt,
        giftId,
        measured,
        measure,
        rate,
        service,
        channelListPrice,
        pendingCancel);
  }

  /** Những dòng nhỏ hiện dưới tên mặt hàng: số cân, mặt hàng trong combo rồi tới tùy chọn. */
  List<String> optionNames() {
    var weight =
        measure == null || measured == null
            ? Stream.<String>empty()
            : Stream.of(measure.label(measured));
    return Stream.of(weight, parts.stream(), options.stream().map(ChosenOption::name))
        .flatMap(Function.identity())
        .toList();
  }

  /** Trả lại thì còn thứ để cất về kho. */
  boolean restockable() {
    return !service;
  }
}
