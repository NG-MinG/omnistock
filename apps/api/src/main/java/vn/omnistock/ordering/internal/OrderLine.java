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
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.GuestOrder;
import vn.omnistock.ordering.LineStatus;
import vn.omnistock.ordering.ServicePeople.Person;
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

  /** Bán nguyên món, không qua bếp. */
  @Getter(AccessLevel.PACKAGE)
  private boolean goods;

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

  private boolean wasted;

  /** Không có gì để trả về kho. */
  private boolean service;

  /** Chụp lúc bán. Trống: không ghi serial (docs/specs/INV-11). */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer warrantyMonths;

  /** Người làm và mức hoa hồng, chụp lúc ghi; cùng trống hoặc cùng có (docs/specs/SVC-2). */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID workerId;

  private @Nullable String workerName;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer commissionPercent;

  /** Dòng báo giá mà chuyến này giao (docs/specs/ORD-9). */
  private @Nullable UUID quoteLineId;

  private Instant sentAt;
  private Instant updatedAt;

  /** Lần báo xong gần nhất. Trống khi chưa xong hoặc đã hoàn tác. */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable Instant readyAt;

  /** Khoản tặng đang có hiệu lực. Dòng vẫn giữ giá; số giảm nằm ở đơn. */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID giftId;

  /**
   * Loại vé buffet (docs/specs/DIN-9). Có mà {@code listPrice} trống thì dòng này là vé; có cả hai
   * thì là món theo vé, {@code unitPrice} chỉ còn tiền tùy chọn.
   */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID buffetPlanId;

  /** Giá bán lẻ lúc gọi, chưa gồm tùy chọn. */
  private @Nullable Long listPrice;

  /** Giá kênh lúc nhập từ file sàn; {@code unitPrice} là giá sàn đã chốt (docs/specs/CHN-7). */
  private @Nullable Long channelListPrice;

  /** Vé đã đổi sang loại khác: không tính tiền, cũng không phải món hủy. */
  private boolean replaced;

  /** Tên các món trong combo, chụp lúc gọi. */
  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> parts;

  /** Nơi làm, chụp lúc gọi. Trống là mọi khu đều thấy. */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable String station;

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
    goods = quote.goods();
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
    var inTicket = quote.inTicket();
    if (inTicket != null) {
      buffetPlanId = inTicket.planId();
      listPrice = inTicket.listPrice();
    }
    status = goods ? LineStatus.READY : LineStatus.SENT;
    sentAt = Instant.now();
    updatedAt = sentAt;
    parts = quote.parts().stream().map(QuotedPart::label).toList();
    station = quote.station();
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
    goods = source.goods;
    service = source.service;
    warrantyMonths = source.warrantyMonths;
    this.quantity = quantity;
    measured = source.measured;
    measure = source.measure;
    rate = source.rate;
    groupSaved = source.groupSaved;
    workerId = source.workerId;
    workerName = source.workerName;
    commissionPercent = source.commissionPercent;
    quoteLineId = source.quoteLineId;
    buffetPlanId = source.buffetPlanId;
    listPrice = source.listPrice;
    channelListPrice = source.channelListPrice;
    replaced = source.replaced;
    note = source.note;
    status = source.status;
    sentAt = source.sentAt;
    readyAt = source.readyAt;
    giftId = source.giftId;
    updatedAt = Instant.now();
    parts = List.copyOf(source.parts);
    station = source.station;
    options.addAll(source.options);
  }

  /** Dòng này còn đúng {@code keep} phần; phần còn lại thành dòng mới y hệt. */
  OrderLine splitOff(int keep) {
    var rest = new OrderLine(this, quantity - keep);
    quantity = keep;
    updatedAt = Instant.now();
    return rest;
  }

  void moveTo(SalesOrder other) {
    orderId = other.id();
    updatedAt = Instant.now();
  }

  void moveTo(LineStatus next) {
    status = next;
    updatedAt = Instant.now();
    if (next == LineStatus.READY) {
      // Database giữ tới micro giây; cắt ở đây để so sánh lại được với giá trị đọc ra.
      readyAt = updatedAt.truncatedTo(ChronoUnit.MICROS);
    }
  }

  /** Về đang nấu, không bao giờ về chưa nấu: món này đã tốn nguyên liệu. */
  void undoReady() {
    status = LineStatus.PREPARING;
    readyAt = null;
    updatedAt = Instant.now();
  }

  boolean canUndoReady(Duration window) {
    return status == LineStatus.READY
        && readyAt != null
        && Instant.now().isBefore(readyAt.plus(window));
  }

  void gift(UUID discountId) {
    giftId = discountId;
    updatedAt = Instant.now();
  }

  /** {@code person} trống là bỏ người đang ghi. */
  void doneBy(@Nullable Person person) {
    if (person != null && !service) {
      throw BusinessException.conflict("NOT_A_SERVICE", name + " không phải dịch vụ");
    }
    workerId = person == null ? null : person.id();
    workerName = person == null ? null : person.name();
    commissionPercent = person == null ? null : person.percentFor(itemId);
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

  /** Gọi trước khi lưu lần đầu. Bán vé là xong, không còn gì để mang ra. */
  void asTicket(UUID planId) {
    buffetPlanId = planId;
    status = LineStatus.SERVED;
  }

  boolean ticket() {
    return buffetPlanId != null && listPrice == null;
  }

  boolean inTicket() {
    return listPrice != null;
  }

  void replace() {
    replaced = true;
    status = LineStatus.VOIDED;
    updatedAt = Instant.now();
  }

  void ungift() {
    giftId = null;
    updatedAt = Instant.now();
  }

  void cancel() {
    wasted = used();
    status = LineStatus.VOIDED;
    updatedAt = Instant.now();
  }

  /** Hủy lúc này thì không trả về kho được nữa: món đã nấu, hoặc hàng đã đưa cho khách. */
  boolean used() {
    return !ticket() && (goods ? status == LineStatus.SERVED : status != LineStatus.SENT);
  }

  boolean charged() {
    return status != LineStatus.VOIDED;
  }

  long amount() {
    return Math.multiplyExact(unitPrice, quantity);
  }

  /**
   * @param from tên bàn đã gọi món này, nếu món được dồn từ bàn khác
   */
  OrderView.OrderLineView view(
      OrderView.@Nullable PendingCancel pendingCancel, @Nullable String from) {
    return new OrderView.OrderLineView(
        id,
        roundId,
        station,
        name,
        optionNames(),
        unitPrice,
        quantity,
        amount(),
        note,
        status,
        goods,
        wasted,
        warrantyMonths,
        sentAt,
        giftId,
        from,
        measured,
        measure,
        rate,
        service,
        workerId,
        workerName,
        ticket(),
        listPrice,
        channelListPrice,
        replaced,
        pendingCancel);
  }

  GuestOrder.GuestLine guestView() {
    return new GuestOrder.GuestLine(
        id, name, optionNames(), quantity, amount(), giftId != null, inTicket(), note, status);
  }

  KitchenLine kitchenView(String orderLabel, @Nullable UUID cancelRequestId, Duration undoWindow) {
    return new KitchenLine(
        id,
        orderId,
        roundId,
        orderLabel,
        station,
        name,
        optionNames(),
        quantity,
        note,
        status,
        sentAt,
        readyAt,
        canUndoReady(undoWindow),
        cancelRequestId);
  }

  /** Những dòng nhỏ hiện dưới tên món: số cân, món trong combo rồi tới tùy chọn. */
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
    return goods && !service && !ticket();
  }
}
