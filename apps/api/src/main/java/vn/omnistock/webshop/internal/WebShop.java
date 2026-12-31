package vn.omnistock.webshop.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.ChronoField;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.PublicCode;
import vn.omnistock.tenancy.VersionedEntity;

/** Trang đặt hàng của một cửa hàng. Mã trang có ngay từ đầu nhưng trang mặc định chưa nhận đơn. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class WebShop extends VersionedEntity {
  static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
  static final int METRES = 1_000;

  /** Cách tính phí giao. Cách kia vẫn được giữ, đổi qua lại không phải nhập lại. */
  enum FeeBy {
    ZONE,
    DISTANCE
  }

  /** Một vùng giao, chủ quán tự đặt tên: "Quận 1", "Dưới 3 km". */
  record Zone(UUID id, String name, long fee) {}

  /** "Tới {@code km} km: phí {@code fee}", tính cả đúng {@code km}. */
  record DistanceFee(int km, long fee) {}

  /**
   * Một nơi trên bản đồ.
   *
   * @param region tỉnh, thành, để tìm địa chỉ của khách đúng vùng
   * @param latitude phần triệu độ, để là số nguyên và so được bằng nhau
   */
  record Place(String label, String region, int latitude, int longitude) {
    static final int PER_DEGREE = 1_000_000;
    private static final int EARTH_METRES = 6_371_000;

    /** Đường chim bay, mét. */
    long straightTo(Place other) {
      var from = Math.toRadians(latitude / (double) PER_DEGREE);
      var to = Math.toRadians(other.latitude / (double) PER_DEGREE);
      var up = Math.sin((to - from) / 2);
      var aside = Math.sin(Math.toRadians((other.longitude - longitude) / (double) PER_DEGREE) / 2);
      var part = up * up + Math.cos(from) * Math.cos(to) * aside * aside;
      return Math.round(2 * EARTH_METRES * Math.asin(Math.sqrt(part)));
    }
  }

  /**
   * @param opensAt phút trong ngày, {@code closesAt} cũng vậy
   * @param freeShipFrom trống là không có
   * @param freeShipWithinKm chỉ dùng khi tính theo km; trống là bao xa cũng được miễn
   * @param distanceFees gần tới xa; bậc cuối là nơi xa nhất cửa hàng giao
   */
  record Settings(
      boolean accepting,
      int opensAt,
      int closesAt,
      boolean pickup,
      boolean delivery,
      int leadMinutes,
      long minTotal,
      @Nullable Long freeShipFrom,
      boolean checkStock,
      boolean booking,
      List<Zone> zones,
      FeeBy feeBy,
      @Nullable Place place,
      List<DistanceFee> distanceFees,
      @Nullable Integer freeShipWithinKm) {
    Settings {
      zones = List.copyOf(zones);
      distanceFees = List.copyOf(distanceFees);
    }

    long furthestMetres() {
      return distanceFees.isEmpty() ? 0 : (long) distanceFees.getLast().km() * METRES;
    }

    /** Trống: xa hơn bậc cuối. */
    Optional<Long> feeAt(int metres) {
      return distanceFees.stream()
          .filter(f -> metres <= (long) f.km() * METRES)
          .findFirst()
          .map(DistanceFee::fee);
    }

    /** Tiền món từ mức này thì miễn phí giao. Chưa đo được mà có giới hạn km thì không miễn. */
    @Nullable Long freeShipFromAt(@Nullable Integer metres) {
      if (feeBy == FeeBy.ZONE || freeShipWithinKm == null) {
        return freeShipFrom;
      }
      return metres != null && metres <= (long) freeShipWithinKm * METRES ? freeShipFrom : null;
    }

    static final Settings CLOSED =
        new Settings(
            false,
            8 * 60,
            21 * 60,
            true,
            false,
            30,
            0,
            null,
            false,
            false,
            List.of(),
            FeeBy.ZONE,
            null,
            List.of(),
            null);
  }

  @Id private UUID storeId;
  private String secret;
  private boolean accepting;
  private int opensAt;
  private int closesAt;
  private boolean pickup;
  private boolean delivery;
  private int leadMinutes;
  private long minTotal;
  private @Nullable Long freeShipFrom;
  private boolean checkStock;

  /** Khách đặt bàn qua trang này được, không phụ thuộc {@code accepting}. */
  private boolean booking;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<Zone> zones;

  @Enumerated(EnumType.STRING)
  private FeeBy feeBy;

  @JdbcTypeCode(SqlTypes.JSON)
  private @Nullable Place place;

  @JdbcTypeCode(SqlTypes.JSON)
  private List<DistanceFee> distanceFees;

  private @Nullable Integer freeShipWithinKm;

  @SuppressWarnings("NullAway.Init") // change() điền nốt
  WebShop(UUID storeId, Settings settings) {
    this.storeId = storeId;
    secret = PublicCode.newSecret();
    change(settings);
  }

  void change(Settings wanted) {
    accepting = wanted.accepting();
    opensAt = wanted.opensAt();
    closesAt = wanted.closesAt();
    pickup = wanted.pickup();
    delivery = wanted.delivery();
    leadMinutes = wanted.leadMinutes();
    minTotal = wanted.minTotal();
    freeShipFrom = wanted.freeShipFrom();
    checkStock = wanted.checkStock();
    booking = wanted.booking();
    zones = wanted.zones();
    feeBy = wanted.feeBy();
    place = wanted.place();
    distanceFees = wanted.distanceFees();
    freeShipWithinKm = wanted.freeShipWithinKm();
  }

  Settings settings() {
    return new Settings(
        accepting,
        opensAt,
        closesAt,
        pickup,
        delivery,
        leadMinutes,
        minTotal,
        freeShipFrom,
        checkStock,
        booking,
        zones,
        feeBy,
        place,
        distanceFees,
        freeShipWithinKm);
  }

  void useNewSecret() {
    secret = PublicCode.newSecret();
  }

  boolean openAt(Instant time) {
    int minute = time.atZone(ZONE).toLocalTime().get(ChronoField.MINUTE_OF_DAY);
    return minute >= opensAt && minute < closesAt;
  }

  /** {@code due} trống là càng sớm càng tốt. Cho lệch 5 phút vì khách còn điền địa chỉ. */
  boolean canServe(@Nullable Instant due, Instant now, Duration furthest) {
    if (due == null) {
      return openAt(now);
    }
    return openAt(due)
        && !due.isBefore(now.plus(Duration.ofMinutes(Math.max(0, leadMinutes - 5))))
        && !due.isAfter(now.plus(furthest));
  }

  /** Cho lệch 5 phút vì khách còn điền tên. */
  boolean canSeat(Instant at, Instant now, Duration notice, Duration furthest) {
    return openAt(at)
        && !at.isBefore(now.plus(notice).minus(Duration.ofMinutes(5)))
        && !at.isAfter(now.plus(furthest));
  }

  Optional<Zone> zone(@Nullable UUID id) {
    return zones.stream().filter(z -> z.id().equals(id)).findFirst();
  }

  static String clock(int minute) {
    return minute == 24 * 60 ? "24:00" : LocalTime.ofSecondOfDay(minute * 60L).toString();
  }
}
