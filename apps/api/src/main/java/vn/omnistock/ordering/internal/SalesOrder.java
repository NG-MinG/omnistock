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

  /** Chốt lúc tạo. Đơn tại bàn luôn là {@link SalesChannel#DIRECT}. */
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

  /** Tổng đang giảm, gồm cả món tặng. Chỉ {@link OrderPricing} đặt. */
  private long discount;

  /** Mức phí dịch vụ chốt lúc mở bàn; đổi mức của cửa hàng không làm đổi bill này. */
  private int servicePercent;

  /** Tiền phí hiện tại. Chỉ {@link OrderPricing} đặt. */
  private long serviceFee;

  /** Phụ thu bàn đã chốt cho bill này. */
  private long surcharge;

  /** Tiền giờ của bàn đã chốt vào bill này. */
  private long timeCharge;

  /**
   * Phụ thu và tiền giờ đang thu. Phụ thu chỉ tính khi bàn đã được dùng. Chỉ {@link OrderPricing}
   * đặt.
   */
  private long surchargeDue;

  private UUID openedBy;
  private Instant openedAt;
  private @Nullable Instant billPrintedAt;
  private int billPrints;
  private @Nullable Instant closedAt;

  /** Bill chính của bàn. Trống: chính là bill này. */
  @Getter(AccessLevel.NONE)
  private @Nullable UUID mainId;

  private int billNo;

  /** Số khách của cả bàn, chỉ ghi ở bill chính (docs/specs/DIN-7). */
  private @Nullable Integer guests;

  private @Nullable UUID mergedInto;

  /** Khách chọn lúc lập đơn ở quầy; khách gắn vào bill về sau thì module khuyến mãi giữ. */
  private @Nullable UUID buyerId;

  private @Nullable UUID priceGroupId;

  /** Tên nhóm lúc bán, chỉ có khi có món được giá nhóm (docs/specs/CAT-11). */
  private @Nullable String priceGroupName;

  /** Một chuyến giao của báo giá này (docs/specs/ORD-9). */
  private @Nullable UUID quoteId;

  /** Tính tiền cho lịch hẹn này (docs/specs/SVC-1). */
  private @Nullable UUID appointmentId;

  /** Lúc khách đặt trên sàn, chỉ có khi nhập từ file (docs/specs/CHN-7). */
  private @Nullable Instant channelOrderedAt;

  private @Nullable UUID channelImportId;

  /** Đơn đổi hàng, khóa tới khi phiếu trả được quyết. */
  private boolean awaitingReturn;

  SalesOrder(UUID id, UUID storeId, String label, UUID openedBy) {
    this.id = id;
    this.storeId = storeId;
    this.label = label;
    kind = OrderKind.DINE_IN;
    channel = SalesChannel.DIRECT;
    this.openedBy = openedBy;
    status = OrderStatus.OPEN;
    openedAt = Instant.now();
    businessDate = BusinessDay.of(openedAt);
    billNo = 1;
  }

  /** Đơn không có bàn. Nhãn có số đơn nên đặt sau, ở {@link #callFor}. */
  SalesOrder(UUID id, UUID storeId, OrderKind kind, Source source, UUID openedBy) {
    this(id, storeId, "", openedBy);
    this.kind = kind;
    channel = source.channel();
    channelCode = source.code();
  }

  /** Bill tách từ {@code source}: cùng bàn, cùng ngày kinh doanh. */
  SalesOrder(UUID id, SalesOrder source, int billNo, UUID openedBy) {
    this(id, source.storeId, source.label, openedBy);
    businessDate = source.businessDate;
    mainId = source.groupId();
    this.billNo = billNo;
    servicePercent = source.servicePercent;
  }

  void chargeService(int percent) {
    servicePercent = percent;
  }

  /** Nhận món từ bill có mức phí thấp hơn thì theo mức đó: khách không trả quá mức đã thấy. */
  void capService(SalesOrder source) {
    servicePercent = Math.min(servicePercent, source.servicePercent);
  }

  void addSurcharge(long amount) {
    surcharge = Math.addExact(surcharge, amount);
    surchargeDue = surchargeDue == timeCharge ? timeCharge : timeCharge + surcharge;
  }

  void waiveSurcharge() {
    surcharge = 0;
    surchargeDue = timeCharge;
  }

  /** Nơi gọi phải tính lại đơn ngay sau đó. */
  void addTime(long amount) {
    timeCharge = Math.addExact(timeCharge, amount);
    surchargeDue = timeCharge;
  }

  /** Phụ thu đang thu, không gồm tiền giờ. */
  long tableCharge() {
    return surchargeDue - timeCharge;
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

  void serve(@Nullable UUID appointment) {
    appointmentId = appointment;
  }

  void importedBy(UUID importId, Instant orderedAt) {
    channelImportId = importId;
    channelOrderedAt = orderedAt;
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

  /** ID của bill chính, chung cho mọi bill của bàn. */
  UUID groupId() {
    return mainId == null ? id : mainId;
  }

  boolean main() {
    return mainId == null;
  }

  /** Tên cho người thu tiền. Bếp chỉ cần tên bàn, là {@code label}. */
  String title() {
    return billNo == 1 ? label : label + ", bill " + billNo;
  }

  void seat(@Nullable Integer count) {
    guests = count;
  }

  void follow(SalesOrder main) {
    if (guests != null) {
      main.guests = guests + (main.guests == null ? 0 : main.guests);
      guests = null;
    }
    mainId = main.id;
  }

  void standAlone(String newLabel) {
    mainId = null;
    billNo = 1;
    label = newLabel;
  }

  void mergeInto(SalesOrder target) {
    target.addSurcharge(surcharge);
    target.addTime(timeCharge);
    waiveSurcharge();
    addTime(-timeCharge);
    close(OrderStatus.MERGED);
    mergedInto = target.id;
  }

  /** Món từ bill đã in sang đây thì hủy vẫn phải qua quản lý. */
  void printedAsPartOf(SalesOrder source) {
    billPrintedAt = source.billPrintedAt;
  }

  boolean open() {
    return status == OrderStatus.OPEN;
  }

  void requireOpen() {
    if (status == OrderStatus.MERGED) {
      throw BusinessException.conflict("ORDER_CLOSED", title() + " vừa được dồn sang bill khác");
    }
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

  /** Số khách phải trả, với {@code gross} là tổng các món chưa hủy. */
  long total(long gross) {
    return gross - discount + serviceFee + surchargeDue;
  }

  /** Số khách sẽ phải trả nếu tổng giảm là {@code newDiscount}. */
  long totalAfter(long gross, long newDiscount) {
    long net = gross - newDiscount;
    return net + ServiceCharge.fee(servicePercent, net) + surchargeDue;
  }

  /** Trả tổng mới. {@code used}: khách đã dùng món, nên phụ thu bàn có hiệu lực. */
  long reprice(long gross, long newDiscount, boolean used) {
    surchargeDue = timeCharge + (used ? surcharge : 0);
    discount = newDiscount;
    serviceFee = ServiceCharge.fee(servicePercent, gross - newDiscount);
    return total(gross);
  }

  void rename(String newLabel) {
    label = newLabel;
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
