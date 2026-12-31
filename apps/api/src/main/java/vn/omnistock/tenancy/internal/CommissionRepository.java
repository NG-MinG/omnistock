package vn.omnistock.tenancy.internal;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/** Các câu đọc khung nhìn chạy trong phạm vi của đại lý và phải nằm trong transaction. */
interface CommissionRepository extends JpaRepository<Commission, UUID> {
  @Query(
      value =
          """
          select term_id as "id", shop_name as "shopName", percent as "percent",
            paid_amount as "paidAmount", amount as "amount", state as "state",
            earned_on as "earnedOn", releases_on as "releasesOn"
          from partner_commission order by created_at desc, term_id limit :shown
          """,
      nativeQuery = true)
  List<Row> findLatest(int shown);

  @Query(
      value =
          """
          select state as "state", cast(sum(amount) as bigint) as "amount"
          from partner_commission group by state
          """,
      nativeQuery = true)
  List<Total> sumByState();

  interface Row {
    UUID getId();

    String getShopName();

    int getPercent();

    long getPaidAmount();

    long getAmount();

    String getState();

    LocalDate getEarnedOn();

    LocalDate getReleasesOn();
  }

  interface Total {
    String getState();

    long getAmount();
  }
}
