package vn.omnistock.appointment.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

interface ServiceWorkerRepository extends JpaRepository<ServiceWorker, UUID> {
  @Query(
      """
      select distinct w from ServiceWorker w left join fetch w.rates
      where w.storeId = :storeId order by w.name, w.id\
      """)
  List<ServiceWorker> findStaff(UUID storeId);

  @Query(
      """
      select distinct w from ServiceWorker w left join fetch w.rates
      where w.storeId = :storeId and w.id in :ids\
      """)
  List<ServiceWorker> findStaff(UUID storeId, Collection<UUID> ids);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select w from ServiceWorker w where w.storeId = :storeId and w.id in :ids order by w.id")
  List<ServiceWorker> lockAll(UUID storeId, Collection<UUID> ids);

  boolean existsByStoreIdAndActiveTrueAndNameIgnoreCaseAndIdNot(UUID storeId, String name, UUID id);

  boolean existsByIdAndStoreId(UUID id, UUID storeId);

  /** Xếp lịch cho một người và ngừng người đó đều khóa dòng này trước. */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select w from ServiceWorker w where w.id = :id and w.storeId = :storeId")
  Optional<ServiceWorker> lock(UUID id, UUID storeId);
}

interface AppointmentRepository extends JpaRepository<Appointment, UUID> {
  @Query(
      """
      select distinct a from Appointment a left join fetch a.services
      where a.storeId = :storeId and a.businessDate = :date
      order by a.startsAt, a.id\
      """)
  List<Appointment> findDay(UUID storeId, LocalDate date);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from Appointment a where a.id = :id and a.storeId = :storeId")
  Optional<Appointment> lock(UUID id, UUID storeId);

  @Query(
      """
      select count(a) > 0 from Appointment a
      where a.workerId = :workerId and a.id <> :except and a.status = BOOKED
        and a.startsAt < :to and a.endsAt > :from\
      """)
  boolean overlaps(UUID workerId, UUID except, Instant from, Instant to);

  @Query(
      """
      select count(a) > 0 from Appointment a
      where a.workerId = :workerId and a.status = BOOKED and a.businessDate >= :today\
      """)
  boolean anyWaitingFor(UUID workerId, LocalDate today);

  @Query(
      """
      select distinct a.businessDate from Appointment a
      where a.workerId = :workerId and a.status = BOOKED and a.businessDate >= :today\
      """)
  List<LocalDate> findWaitingDays(UUID workerId, LocalDate today);
}

interface WorkerPaymentRepository extends JpaRepository<WorkerPayment, UUID> {
  Optional<WorkerPayment> findByIdAndStoreId(UUID id, UUID storeId);

  /** Chỉ lấy ID: phải khóa người làm trước rồi mới được đọc lần chốt. */
  @Query("select p.workerId from WorkerPayment p where p.id = :id and p.storeId = :storeId")
  Optional<UUID> findWorkerId(UUID id, UUID storeId);

  Optional<WorkerPayment> findFirstByWorkerIdAndVoidedAtIsNullOrderByToDateDesc(UUID workerId);

  List<WorkerPayment> findAllByWorkerIdAndStoreIdOrderByCreatedAtDescIdDesc(
      UUID workerId, UUID storeId, Limit limit);

  @Query(
      """
      select count(p) > 0 from WorkerPayment p
      where p.workerId in :workerIds and p.voidedAt is null
        and p.fromDate <= :day and p.toDate >= :day\
      """)
  boolean covers(Collection<UUID> workerIds, LocalDate day);
}
