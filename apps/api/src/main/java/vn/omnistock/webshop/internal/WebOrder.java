package vn.omnistock.webshop.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Đơn khách gửi từ trang đặt hàng, hoặc nhân viên nhập khi khách chốt trong tin nhắn. Khi cửa hàng
 * bắt đầu làm thì có đơn bán cùng ID; tiền và mặt hàng từ đó nằm ở đơn bán, đây chỉ còn việc giao.
 */
@Entity
@DynamicUpdate
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class WebOrder extends VersionedEntity {
  /** Cửa hàng không nhận trong lúc này thì đơn hết hạn; đơn hẹn giờ thì lâu hơn. */
  record Waits(Duration now, Duration scheduled) {
    /** Nhân viên nhập là nhận luôn, không có lúc chờ. */
    static final Waits NONE = new Waits(Duration.ZERO, Duration.ZERO);
  }

  /** Đúng một trong hai: máy của khách tự đặt, hoặc nhân viên nhập. */
  record Origin(ShopChannel channel, @Nullable String guestHash, @Nullable UUID createdBy) {
    static Origin guest(ShopChannel channel, String guestHash) {
      return new Origin(channel, guestHash, null);
    }

    static Origin staff(ShopChannel channel, UUID createdBy) {
      return new Origin(channel, null, createdBy);
    }
  }

  enum Status {
    WAITING,
    /** Chỉ đơn hẹn giờ: cửa hàng đã nhận, chưa làm. */
    ACCEPTED,
    PREPARING,
    DELIVERING,
    /**
     * Khách đã nhận hàng, người của cửa hàng đang giữ tiền. Đơn vị giao hàng thì qua thẳng DONE.
     */
    DELIVERED,
    /** Không giao được, hàng về cửa hàng. */
    RETURNED,
    DONE,
    REJECTED,
    CANCELLED;

    boolean ended() {
      return this == DONE || this == REJECTED || this == CANCELLED;
    }
  }

  /**
   * Tên, giá chụp lúc khách đặt. {@code measured}: số cân, chỉ có ở đơn nhân viên nhập; khi đó
   * {@code unitPrice} đã là tiền của cả lần cân.
   */
  record Line(
      UUID itemId,
      List<UUID> optionIds,
      int quantity,
      @Nullable Integer measured,
      @Nullable Measure measure,
      @Nullable String note,
      String name,
      List<String> options,
      long unitPrice) {
    static Line of(RoundLine wanted, MenuQuotes.Quote quote) {
      return new Line(
          wanted.itemId(),
          wanted.optionIds(),
          wanted.quantity(),
          wanted.measured(),
          quote.weighed() == null ? null : quote.weighed().measure(),
          wanted.note(),
          quote.name(),
          quote.details(),
          quote.unitPrice());
    }

    RoundLine toRoundLine() {
      return new RoundLine(itemId, optionIds, quantity, measured, note);
    }

    long amount() {
      return Math.multiplyExact(unitPrice, quantity);
    }
  }

  /**
   * @param address trống là khách tới lấy. Phí theo km thì đây là địa chỉ máy chủ đã đo
   * @param addressDetail phần khách tự gõ thêm, để riêng vì chưa ai kiểm
   */
  record Contact(
      String name,
      String phone,
      @Nullable String address,
      @Nullable String addressDetail,
      @Nullable String note) {
    Contact at(@Nullable String measured) {
      return new Contact(name, phone, measured, addressDetail, note);
    }
  }

  /** {@code zone}, {@code metres} cùng trống: khách tới lấy. */
  record Terms(
      @Nullable String zone,
      @Nullable Integer metres,
      long fee,
      long total,
      @Nullable Instant dueAt) {}

  /** Ai mang đi: đúng một trong hai, người của cửa hàng hoặc đơn vị giao hàng kèm mã vận đơn. */
  record Carrier(@Nullable UUID driverId, @Nullable UUID courierId, @Nullable String code) {}

  @Id private UUID id;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private ShopChannel channel;

  /** Băm khóa điện thoại của khách tự đặt; trống khi nhân viên nhập. */
  private @Nullable String guestHash;

  private @Nullable UUID createdBy;
  private @Nullable String guestName;
  private String phone;
  private boolean delivery;
  private @Nullable String address;
  private @Nullable String addressDetail;
  private @Nullable String zone;

  @Column(name = "distance_m")
  private @Nullable Integer metres;

  private @Nullable String note;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<Line> lines;

  private long deliveryFee;
  private long total;
  private @Nullable Instant dueAt;

  @Enumerated(EnumType.STRING)
  private Status status;

  private @Nullable String reason;
  private @Nullable UUID driverId;
  private @Nullable UUID courierId;
  private @Nullable String courierCode;
  private Instant placedAt;
  private Instant expiresAt;
  private @Nullable UUID decidedBy;
  private @Nullable Instant decidedAt;
  private @Nullable Instant dispatchedAt;
  private @Nullable Instant deliveredAt;
  private @Nullable Instant endedAt;

  WebOrder(
      UUID id,
      UUID storeId,
      Origin origin,
      Contact contact,
      Terms terms,
      List<Line> lines,
      Waits waits) {
    this.id = id;
    this.storeId = storeId;
    channel = origin.channel();
    guestHash = origin.guestHash();
    createdBy = origin.createdBy();
    guestName = contact.name();
    phone = contact.phone();
    address = contact.address();
    note = contact.note();
    addressDetail = contact.addressDetail();
    delivery = contact.address() != null;
    zone = terms.zone();
    metres = terms.metres();
    deliveryFee = terms.fee();
    total = terms.total();
    dueAt = terms.dueAt();
    this.lines = List.copyOf(lines);
    status = Status.WAITING;
    placedAt = Instant.now();
    expiresAt = placedAt.plus(waits.now());
    if (dueAt != null) {
      var latest = placedAt.plus(waits.scheduled());
      expiresAt = dueAt.isBefore(latest) ? dueAt : latest;
    }
  }

  boolean expired() {
    return status == Status.WAITING && !expiresAt.isAfter(Instant.now());
  }

  /** Lần gửi lại của cùng một đơn. */
  boolean isSame(Origin origin, Contact contact, @Nullable Instant due, List<RoundLine> wanted) {
    return new Origin(channel, guestHash, createdBy).equals(origin)
        && contact.phone().equals(phone)
        && Objects.equals(contact.address(), address)
        && Objects.equals(contact.addressDetail(), addressDetail)
        && Objects.equals(due, dueAt)
        && roundLines().equals(wanted);
  }

  List<RoundLine> roundLines() {
    return lines.stream().map(Line::toRoundLine).toList();
  }

  void accept(UUID by) {
    decide(Status.ACCEPTED, by);
  }

  void prepare(UUID by) {
    decide(Status.PREPARING, by);
  }

  void reject(UUID by, String why) {
    decide(Status.REJECTED, by);
    reason = why;
    endedAt = decidedAt;
  }

  void withdraw() {
    status = Status.CANCELLED;
    reason = "Khách tự hủy";
    endedAt = Instant.now();
  }

  void dispatch(Carrier carrier) {
    status = Status.DELIVERING;
    driverId = carrier.driverId();
    courierId = carrier.courierId();
    courierCode = carrier.code();
    reason = null;
    dispatchedAt = Instant.now();
  }

  @Nullable Carrier carrier() {
    return driverId == null && courierId == null
        ? null
        : new Carrier(driverId, courierId, courierCode);
  }

  void delivered() {
    status = Status.DELIVERED;
    deliveredAt = Instant.now();
  }

  void returned(String why) {
    status = Status.RETURNED;
    reason = why;
  }

  /** Đơn bán vừa đóng: đủ tiền là xong, không còn mặt hàng nào là đã hủy. */
  void close(boolean completed) {
    status = completed ? Status.DONE : Status.CANCELLED;
    endedAt = Instant.now();
  }

  /** Quá hạn giữ thông tin khách. */
  void forgetGuest(@Nullable String maskedPhone) {
    guestName = null;
    address = null;
    addressDetail = null;
    note = null;
    phone = maskedPhone == null ? "••••" : maskedPhone;
  }

  void require(String what, Status... allowed) {
    if (expired()) {
      throw BusinessException.conflict(
          "WEB_ORDER_EXPIRED", "Đơn này chờ quá lâu nên đã hết hiệu lực, hãy gọi lại cho khách");
    }
    if (!List.of(allowed).contains(status)) {
      throw BusinessException.conflict("WEB_ORDER_CHANGED", what);
    }
  }

  private void decide(Status next, UUID by) {
    status = next;
    decidedBy = by;
    decidedAt = Instant.now();
  }
}
