package vn.omnistock.printing.internal;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.printing.PrintKind;

interface PrintEntryRepository extends JpaRepository<PrintEntry, UUID> {
  /** Hai máy in cùng một chứng từ thì lần lượt, nên số lần in không trùng. */
  @Query(
      nativeQuery = true,
      value =
          """
          select count(*) from pg_advisory_xact_lock(
            hashtextextended('print:' || cast(:documentId as text), 0))\
          """)
  long lockDocument(UUID documentId);

  @Query(
      """
      select coalesce(max(e.number), 0) from PrintEntry e
      where e.kind = :kind and e.documentId = :documentId
        and coalesce(e.part, '') = coalesce(:part, '')\
      """)
  int lastNumber(PrintKind kind, UUID documentId, @Nullable String part);

  @Query(
      """
      select e from PrintEntry e
      where e.storeId = :storeId
        and (:kind is null or e.kind = :kind)
        and (:by is null or e.printedBy = :by)
        and (:again = false or e.number > 1)
        and (e.printedAt < :at or (e.printedAt = :at and e.id < :before))
      order by e.printedAt desc, e.id desc\
      """)
  List<PrintEntry> latest(
      UUID storeId,
      @Nullable PrintKind kind,
      @Nullable UUID by,
      boolean again,
      Instant at,
      UUID before,
      Limit limit);

  @Query(
      """
      select distinct e.printedBy from PrintEntry e
      where e.storeId = :storeId and e.printedAt >= :since\
      """)
  List<UUID> peopleSince(UUID storeId, Instant since);
}

interface PrintTemplateRepository extends JpaRepository<PrintTemplate, UUID> {
  List<PrintTemplate> findAllByStoreId(UUID storeId);

  Optional<PrintTemplate> findByStoreIdAndKind(UUID storeId, PrintKind kind);
}
