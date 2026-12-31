package vn.omnistock.customer.internal;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface CustomerRepository extends JpaRepository<Customer, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select c from Customer c where c.id = :id")
  Optional<Customer> lock(UUID id);

  boolean existsByPhoneAndIdNot(String phone, UUID id);

  /** {@code typed} trống là mọi khách; {@code digits} trống là không tìm theo số. */
  @Query(
      """
      select c from Customer c where c.erasedAt is null
        and (:typed = '' or concat(' ', c.search) like concat('% ', :typed, '%')
          or (:digits <> '' and c.phone like concat('%', :digits, '%')))
      order by c.name, c.id\
      """)
  List<Customer> search(String typed, String digits, Limit limit);
}

interface CustomerConsentRepository extends JpaRepository<CustomerConsent, Long> {}

interface CustomerEntryRepository extends JpaRepository<CustomerEntry, Long> {
  Optional<CustomerEntry> findBySourceId(UUID sourceId);

  List<CustomerEntry> findAllByCustomerIdAndIdLessThanOrderByIdDesc(
      UUID customerId, long before, Limit limit);

  /** Tổng các dòng từ {@code from} trở đi, để biết số dư ngay trước đó. */
  @Query(
      """
      select coalesce(sum(e.amount), 0) from CustomerEntry e
      where e.customerId = :customerId and e.id >= :from\
      """)
  long sumFrom(UUID customerId, long from);

  @Query("select coalesce(sum(e.amount), 0) from CustomerEntry e where e.customerId = :customerId")
  long debt(UUID customerId);

  /** {@code since}: ngày của khoản cũ nhất chưa trả hết, tính trả khoản cũ trước. */
  interface Owing {
    UUID getCustomerId();

    long getDebt();

    LocalDate getSince();
  }

  /**
   * Khách còn nợ. Cộng ngược từ khoản mới nhất tới khi đủ số đang nợ; khoản cuối cùng cộng tới là
   * khoản cũ nhất chưa trả hết.
   *
   * @param only null là mọi khách
   */
  @Query(
      nativeQuery = true,
      value =
          """
          with owed as (
            select customer_id, sum(amount) as debt from customer_entry
            where tenant_id = current_tenant_id()
              and (cast(:only as uuid) is null or customer_id = cast(:only as uuid))
            group by customer_id having sum(amount) > 0),
          charged as (
            select e.customer_id, e.business_date, o.debt,
              sum(e.amount) over (partition by e.customer_id order by e.id desc) - e.amount as newer
            from customer_entry e join owed o on o.customer_id = e.customer_id
            where e.tenant_id = current_tenant_id() and e.amount > 0)
          select customer_id as "customerId", cast(debt as bigint) as "debt",
            min(business_date) as "since"
          from charged where newer < debt group by customer_id, debt\
          """)
  List<Owing> owing(@Nullable UUID only);

  /** Phần chưa trả của một đơn, hoặc của khoản nợ không gắn đơn nào. */
  interface Unpaid {
    @Nullable UUID getOrderId();

    long getAmount();
  }

  /**
   * Số đang nợ chia về từng đơn, tính trả khoản cũ trước như {@link #owing}. Hàng trả lại trừ đúng
   * vào đơn của nó. Tổng luôn bằng {@link #debt}.
   */
  @Query(
      nativeQuery = true,
      value =
          """
          with charged as (
            select order_id, min(id) as first, sum(amount) as amount from customer_entry
            where tenant_id = current_tenant_id() and customer_id = :customerId
              and (order_id is not null or amount > 0)
            group by order_id, case when order_id is null then id end
            having sum(amount) > 0),
          stacked as (
            select order_id, first, amount,
              sum(amount) over (order by first desc) - amount as newer
            from charged)
          select order_id as "orderId",
            cast(least(amount, cast(:debt as bigint) - newer) as bigint) as "amount"
          from stacked where newer < cast(:debt as bigint) order by first\
          """)
  List<Unpaid> unpaid(UUID customerId, long debt);
}
