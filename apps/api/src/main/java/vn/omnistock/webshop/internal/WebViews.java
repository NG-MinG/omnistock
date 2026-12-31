package vn.omnistock.webshop.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.customer.PhoneNumber;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings.InForce;
import vn.omnistock.tenancy.StaffDirectory.Colleague;
import vn.omnistock.tenancy.StoreSign;
import vn.omnistock.webshop.internal.MapProvider.Suggestion;
import vn.omnistock.webshop.internal.WebOrder.Status;
import vn.omnistock.webshop.internal.WebShop.DistanceFee;
import vn.omnistock.webshop.internal.WebShop.FeeBy;
import vn.omnistock.webshop.internal.WebShop.Settings;
import vn.omnistock.webshop.internal.WebShop.Zone;

/**
 * @param code trống: chưa lưu lần nào nên chưa có đường dẫn
 * @param mapProvider trống: máy chủ chưa nối bản đồ nên chưa tính phí theo km được
 */
record WebShopView(
    Settings settings,
    @Nullable String code,
    @Nullable Integer version,
    @Nullable String mapProvider) {}

/** {@code unmeasured} chỉ có khi bản đồ hỏng: khách chọn khu vực thay cho địa chỉ gợi ý. */
record GuestPlaces(List<Suggestion> places, @Nullable DeliveryQuote unmeasured) {}

/**
 * Phí giao tới một địa chỉ. {@code metres}, {@code fee} trống là chưa đo được: phí theo khu vực.
 *
 * @param freeShipFrom tiền mặt hàng từ mức này thì miễn phí giao tới đây
 * @param quote phiếu gửi kèm đơn, dùng được tới {@code expiresAt}
 */
record DeliveryQuote(
    @Nullable String address,
    @Nullable Integer metres,
    @Nullable Long fee,
    @Nullable Long freeShipFrom,
    String quote,
    Instant expiresAt) {}

record DistanceCheck(String address, int metres) {}

/**
 * Trang đặt hàng dưới mắt khách.
 *
 * @param openNow đang trong giờ nhận đơn và cửa hàng không tạm nghỉ
 * @param mapProvider nơi nhận địa chỉ khách gõ, khi phí tính theo km
 * @param daysAhead hẹn giờ nhận xa nhất
 * @param guestDetailsKeptDays giữ tên, số điện thoại sau khi đơn xong bao lâu
 */
record ShopFront(
    String name,
    @Nullable UUID logoId,
    @Nullable String address,
    @Nullable String phone,
    boolean training,
    boolean accepting,
    boolean openNow,
    int opensAt,
    int closesAt,
    boolean pickup,
    boolean delivery,
    int leadMinutes,
    long minTotal,
    @Nullable Long freeShipFrom,
    int daysAhead,
    int guestDetailsKeptDays,
    List<Zone> zones,
    FeeBy feeBy,
    List<DistanceFee> distanceFees,
    @Nullable Integer freeShipWithinKm,
    @Nullable String mapProvider) {
  static ShopFront of(WebShop shop, StoreSign sign, InForce rules, @Nullable String mapProvider) {
    boolean byDistance = shop.feeBy() == FeeBy.DISTANCE;
    return new ShopFront(
        sign.name(),
        sign.logoId(),
        sign.address(),
        sign.phone(),
        sign.training(),
        shop.accepting(),
        shop.accepting() && shop.openAt(Instant.now()),
        shop.opensAt(),
        shop.closesAt(),
        shop.pickup(),
        shop.delivery(),
        shop.leadMinutes(),
        shop.minTotal(),
        shop.freeShipFrom(),
        rules.count(Setting.WEB_ORDER_AHEAD),
        rules.count(Setting.GUEST_DETAILS_KEPT),
        shop.zones(),
        shop.feeBy(),
        byDistance ? shop.distanceFees() : List.of(),
        byDistance ? shop.freeShipWithinKm() : null,
        byDistance ? mapProvider : null);
  }
}

/** Trạng thái để hiện: {@code EXPIRED} suy từ đồng hồ, không lưu. */
enum WebOrderState {
  WAITING,
  ACCEPTED,
  PREPARING,
  DELIVERING,
  DELIVERED,
  RETURNED,
  DONE,
  REJECTED,
  CANCELLED,
  EXPIRED;

  static WebOrderState of(WebOrder order) {
    return order.expired() ? EXPIRED : valueOf(order.status().name());
  }
}

/** {@code measured}: số cân, trống với mặt hàng thường. */
record WebOrderLine(
    String name,
    List<String> options,
    int quantity,
    @Nullable Integer measured,
    @Nullable Measure measure,
    long amount,
    @Nullable String note) {
  static List<WebOrderLine> of(WebOrder order) {
    return order.lines().stream()
        .map(l ->
            new WebOrderLine(
                l.name(),
                l.options(),
                l.quantity(),
                l.measured(),
                l.measure(),
                l.amount(),
                l.note()))
        .toList();
  }
}

/** Đơn của chính khách. Không có tên người giao hay người nhận đơn. */
record GuestWebOrder(
    UUID id,
    WebOrderState state,
    boolean delivery,
    List<WebOrderLine> lines,
    long deliveryFee,
    long total,
    @Nullable Instant dueAt,
    Instant placedAt,
    Instant expiresAt,
    @Nullable String reason) {
  static GuestWebOrder of(WebOrder o) {
    return new GuestWebOrder(
        o.id(),
        WebOrderState.of(o),
        o.delivery(),
        WebOrderLine.of(o),
        o.deliveryFee(),
        o.total(),
        o.dueAt(),
        o.placedAt(),
        o.expiresAt(),
        o.status() == Status.REJECTED || o.status() == Status.RETURNED ? o.reason() : null);
  }
}

/**
 * Đơn dưới mắt nhân viên.
 *
 * @param channel đường khách vào trang, hoặc nơi khách nhắn tin
 * @param typed nhân viên nhập, không phải khách tự đặt
 * @param phone đủ số khi đơn chưa xong, sau đó chỉ còn 3 số cuối
 * @param due số còn phải thu theo đơn bán; trống khi chưa làm hoặc đã xong
 * @param courier đơn vị giao hàng ngoài đang mang đơn, thay cho người giao của cửa hàng
 * @param addressDetail phần khách tự gõ thêm, không ai kiểm
 * @param metres quãng đường đã đo; trống mà cửa hàng tính theo km là chưa đo được
 */
record WebOrderView(
    UUID id,
    ShopChannel channel,
    boolean typed,
    WebOrderState state,
    boolean delivery,
    @Nullable String guestName,
    String phone,
    @Nullable String address,
    @Nullable String addressDetail,
    @Nullable String zone,
    @Nullable Integer metres,
    @Nullable String note,
    List<WebOrderLine> lines,
    long deliveryFee,
    long total,
    @Nullable Long due,
    @Nullable Instant dueAt,
    Instant placedAt,
    Instant expiresAt,
    @Nullable String reason,
    @Nullable UUID driverId,
    @Nullable String driverName,
    @Nullable UUID courierId,
    @Nullable String courier,
    @Nullable String courierCode,
    @Nullable Instant dispatchedAt,
    @Nullable Instant deliveredAt,
    @Nullable Instant endedAt) {
  static WebOrderView of(
      WebOrder o, @Nullable Long due, @Nullable String driverName, @Nullable String courier) {
    var masked = o.phone().startsWith("•") ? o.phone() : PhoneNumber.masked(o.phone());
    return new WebOrderView(
        o.id(),
        o.channel(),
        o.createdBy() != null,
        WebOrderState.of(o),
        o.delivery(),
        o.guestName(),
        o.status().ended() && masked != null ? masked : o.phone(),
        o.address(),
        o.addressDetail(),
        o.zone(),
        o.metres(),
        o.note(),
        WebOrderLine.of(o),
        o.deliveryFee(),
        o.total(),
        due,
        o.dueAt(),
        o.placedAt(),
        o.expiresAt(),
        o.reason(),
        o.driverId(),
        driverName,
        o.courierId(),
        courier,
        o.courierCode(),
        o.dispatchedAt(),
        o.deliveredAt(),
        o.endedAt());
  }
}

record Deliverer(UUID userId, String name, boolean driver) {
  static Deliverer of(Colleague c) {
    return new Deliverer(c.userId(), c.name(), c.roles().contains(Role.DRIVER));
  }
}
