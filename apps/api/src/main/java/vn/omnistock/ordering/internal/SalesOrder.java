package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.tenancy.VersionedEntity;

/** Mọi lệnh ghi vào đơn đều khóa dòng này trước, nên thao tác trên cùng một đơn luôn lần lượt. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SalesOrder extends VersionedEntity {
  /** {@code code}: mã đơn trên sàn, có khi và chỉ khi kênh là sàn. */
  record Source(SalesChannel channel, @Nullable String code) {
    static final Source DIRECT = new Source(SalesChannel.DIRECT, null);
  }

  @Id private UUID id;
  private UUID storeId;
  private String label;

  @Enumerated(EnumType.STRING)
  private OrderKind kind;

  /** Chốt lúc tạo. */
  @Enumerated(EnumType.STRING)
  private SalesChannel channel;

  /** Mã đơn trên sàn, chỉ có khi kênh là sàn. */
  private @Nullable String channelCode;

  /** Số trong ngày kinh doanh của cửa hàng, để gọi khách và tìm đơn. */
  private int number;

  @Enumerated(EnumType.STRING)
  private OrderStatus status;

  private LocalDate businessDate;
  private long paid;
  private long refunded;

  /** Tổng đang giảm, gồm cả mặt hàng tặng. Chỉ {@link OrderPricing} đặt. */
  private long discount;

  /** Phí giao hàng đã báo cho khách. */
  private long surcharge;

  /** Phần đang thu: 0 khi đơn không còn mặt hàng. Chỉ {@link OrderPricing} đặt. */
  private long surchargeDue;

  private UUID openedBy;
  private Instant openedAt;
  private @Nullable Instant billPrintedAt;
  private int billPrints;
  private @Nullable Instant closedAt;

  /** Khách chọn lúc lập đơn ở quầy; khách gắn vào bill về sau thì module khuyến mãi giữ. */
  private @Nullable UUID buyerId;

  private @Nullable UUID priceGroupId;

  /** Tên nhóm lúc bán, chỉ có khi có mặt hàng được giá nhóm (docs/specs/CAT-11). */
  private @Nullable String priceGroupName;

  /** Một chuyến giao của báo giá này (docs/specs/ORD-9). */
  private @Nullable UUID quoteId;

  /** Lúc khách đặt trên sàn, chỉ có khi nhập từ file (docs/specs/CHN-7). */
  private @Nullable Instant channelOrderedAt;

  private @Nullable UUID channelImportId;

  /** Trạng thái bàn giao bên sàn; khác với việc đóng đơn nội bộ. */
  private boolean channelHandedOver;

  /** Đơn đổi hàng, khóa tới khi phiếu trả được quyết. */
  private boolean awaitingReturn;

  /** Nhãn có số đơn nên đặt sau, ở {@link #callFor}. */
  SalesOrder(UUID id, UUID storeId, OrderKind kind, Source source, UUID openedBy) {
    this.id = id;
    this.storeId = storeId;
    label = "";
    this.kind = kind;
    channel = source.channel();
    channelCode = source.code();
    this.openedBy = openedBy;
    status = OrderStatus.OPEN;
    openedAt = Instant.now();
    businessDate = BusinessDay.of(openedAt);
  }

  /** Nơi gọi phải tính lại đơn sau khi gửi mặt hàng. */
  void addSurcharge(long amount) {
    surcharge = Math.addExact(surcharge, amount);
  }

  void waiveSurcharge() {
    surcharge = 0;
    surchargeDue = 0;
  }

  void numbered(int value) {
    number = value;
  }

  void soldTo(@Nullable UUID buyer, @Nullable UUID priceGroup) {
    buyerId = buyer;
    priceGroupId = priceGroup;
  }

  void deliver(@Nullable UUID quote) {
    quoteId = quote;
  }

  void importedBy(UUID importId, Instant orderedAt, boolean handedOver) {
    channelImportId = importId;
    channelOrderedAt = orderedAt;
    channelHandedOver = handedOver;
  }

  void markChannelHandedOver() {
    channelHandedOver = true;
  }

  void pricedFor(String group) {
    priceGroupName = group;
  }

  void callFor(@Nullable String guest) {
    label = numberedLabel(guest);
  }

  boolean isFor(OrderKind wanted, Source source, @Nullable String guest) {
    return kind == wanted
        && channel == source.channel()
        && Objects.equals(channelCode, source.code())
        && label.equals(numberedLabel(guest));
  }

  private String numberedLabel(@Nullable String guest) {
    var place =
        kind == OrderKind.DELIVERY
            ? "Giao"
            : channel != SalesChannel.DIRECT
                ? channel.title()
                : kind == OrderKind.COUNTER ? "Quầy" : "Mang đi";
    return Stream.of(place + " " + number, channelCode, guest)
        .filter(Objects::nonNull)
        .collect(Collectors.joining(" – "));
  }

  boolean open() {
    return status == OrderStatus.OPEN;
  }

  void requireOpen() {
    if (!open()) {
      throw BusinessException.conflict("ORDER_CLOSED", "Đơn này đã đóng");
    }
    if (awaitingReturn) {
      throw BusinessException.conflict("RETURN_PENDING", "Hàng trả của đơn này đang chờ duyệt");
    }
  }

  /** Tiền đang giữ của khách. */
  long held() {
    return paid - refunded;
  }

  /** Số khách phải trả, với {@code gross} là tổng các mặt hàng chưa hủy. */
  long total(long gross) {
    return gross - discount + surchargeDue;
  }

  /** Số khách sẽ phải trả nếu tổng giảm là {@code newDiscount}. */
  long totalAfter(long gross, long newDiscount) {
    return gross - newDiscount + surchargeDue;
  }

  /** Trả tổng mới. {@code used}: đơn còn mặt hàng, nên phí giao có hiệu lực. */
  long reprice(long gross, long newDiscount, boolean used) {
    surchargeDue = used ? surcharge : 0;
    discount = newDiscount;
    return total(gross);
  }

  void awaitReturn() {
    awaitingReturn = true;
  }

  void returnDecided() {
    awaitingReturn = false;
  }

  void billPrinted() {
    billPrintedAt = Instant.now();
    billPrints++;
  }

  void addPaid(long amount) {
    paid = Math.addExact(paid, amount);
  }

  void addRefunded(long amount) {
    refunded = Math.addExact(refunded, amount);
  }

  void close(OrderStatus result) {
    status = result;
    closedAt = Instant.now();
  }
}
