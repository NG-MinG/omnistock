package vn.omnistock.webshop.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.customer.PhoneNumber;

interface WebShopRepository extends JpaRepository<WebShop, UUID> {
  Optional<WebShop> findBySecret(String secret);

  /** Các đơn đặt cùng một cửa hàng đi lần lượt, nên đếm đơn đang chờ là đúng. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from WebShop s where s.secret = :secret")
  Optional<WebShop> lockBySecret(String secret);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select s from WebShop s where s.storeId = :storeId")
  Optional<WebShop> lock(UUID storeId);

  /** Tính thêm một lượt hỏi bản đồ. Trả 0 nếu hôm nay đã đủ {@code most} lượt. */
  @Modifying
  @Query(
      value =
          """
          insert into map_usage as u (tenant_id, store_id, day, calls)
          values (current_tenant_id(), :storeId, :day, 1)
          on conflict (tenant_id, store_id, day) do update set calls = u.calls + 1
          where u.calls < :most
          """,
      nativeQuery = true)
  int addMapCall(UUID storeId, LocalDate day, int most);
}

interface WebOrderRepository extends JpaRepository<WebOrder, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select o from WebOrder o where o.id = :id and o.storeId = :storeId")
  Optional<WebOrder> lock(UUID id, UUID storeId);

  /** Đọc riêng một cột, để chưa nạp đơn trước khi khóa. */
  @Query(
      """
      select count(o) > 0 from WebOrder o
      where o.id = :id and o.storeId = :storeId and o.courierId is not null\
      """)
  boolean isWithCourier(UUID id, UUID storeId);

  @Query(
      """
      select count(o) from WebOrder o
      where o.storeId = :storeId and o.status = WAITING and o.expiresAt > :now\
      """)
  long countWaiting(UUID storeId, Instant now);

  @Query(
      """
      select count(o) from WebOrder o
      where o.storeId = :storeId and o.status = WAITING and o.expiresAt > :now
        and (o.guestHash = :guestHash or o.phone = :phone)\
      """)
  long countWaitingFrom(UUID storeId, String guestHash, String phone, Instant now);

  List<WebOrder> findAllByGuestHashAndStoreIdOrderByPlacedAtDescIdDesc(
      String guestHash, UUID storeId, Limit limit);

  /** Đơn chưa xong, và đơn mới xong hoặc khách chờ không được từ {@code since}. */
  @Query(
      """
      select o from WebOrder o
      where o.storeId = :storeId and (
        o.status in (ACCEPTED, PREPARING, DELIVERING, DELIVERED, RETURNED)
        or (o.status = WAITING and o.expiresAt > :since)
        or o.endedAt > :since)
      order by coalesce(o.dueAt, o.placedAt), o.id\
      """)
  List<WebOrder> findCurrent(UUID storeId, Instant since, Limit limit);

  @Query(
      """
      select o from WebOrder o
      where o.storeId = :storeId and o.driverId = :driverId
        and o.status in (DELIVERING, DELIVERED)
      order by o.dispatchedAt, o.id\
      """)
  List<WebOrder> findCarriedBy(UUID storeId, UUID driverId);

  @Query(
      """
      select o from WebOrder o
      where o.storeId = :storeId and o.guestName is not null
        and (o.endedAt < :before or (o.status = WAITING and o.expiresAt < :before))
      order by o.placedAt\
      """)
  List<WebOrder> findToForget(UUID storeId, Instant before, Limit limit);

  /** Không có việc nền: cửa hàng còn đơn mới thì thông tin cũ còn được dọn. */
  default void forgetOldGuests(UUID storeId, Instant before) {
    findToForget(storeId, before, Limit.of(100))
        .forEach(o -> o.forgetGuest(PhoneNumber.masked(o.phone())));
  }
}
