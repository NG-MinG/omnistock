package vn.omnistock.stock.internal;

import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.data.domain.Window;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.ApprovalStatus;

interface StockItemRepository extends JpaRepository<StockItem, UUID> {
  boolean existsByNameIgnoreCaseAndActiveTrueAndIdNot(String name, UUID id);

  long countByIdIn(Collection<UUID> ids);

  /** {@code names} phải là chữ thường. */
  @Query("select i from StockItem i where i.active = true and lower(i.name) in :names")
  List<StockItem> findActiveByLowerNames(Collection<String> names);
}

interface RecipeRepository extends JpaRepository<Recipe, UUID> {
  record Single(UUID recipeId, UUID stockItemId, long quantity) {}

  /** Định lượng chỉ trừ đúng một mục kho. */
  @Query(
      """
      select new vn.omnistock.stock.internal.RecipeRepository$Single(r.id, n.stockItemId, n.quantity)
      from Recipe r join r.lines n where r.id in :ids and size(r.lines) = 1\
      """)
  List<Single> singles(Collection<UUID> ids);

  List<Recipe> findAllByTarget(Recipe.Target target);

  /** Mặt hàng, tùy chọn có một vật tư, trong số cửa hàng có ghi sổ, không đủ cho một phần. */
  @Query(
      """
      select distinct r.id from Recipe r join r.lines n
        join StockLevel l on l.id.stockItemId = n.stockItemId and l.id.storeId = :storeId
      where l.onHand - (
          select coalesce(sum(h.quantity), 0L) from StockHold h
          where h.storeId = :storeId and h.stockItemId = n.stockItemId and h.until > :now
        ) < n.quantity
        and exists (
          select 1 from StockEntry e
          where e.storeId = :storeId and e.stockItemId = n.stockItemId
            and e.kind in (RECEIVED, COUNTED, TRANSFERRED_IN))\
      """)
  Set<UUID> lackingAt(UUID storeId, Instant now);
}

interface StockHoldRepository extends JpaRepository<StockHold, UUID> {
  record Held(UUID stockItemId, long quantity) {}

  List<StockHold> findAllByOrderId(UUID orderId);

  List<StockHold> findAllByStoreIdAndOrderIdAndChannelIsNotNull(UUID storeId, UUID orderId);

  boolean existsByStoreIdAndOrderIdAndChannelIsNotNull(UUID storeId, UUID orderId);

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query(
      "select h from StockHold h where h.storeId = :storeId and h.channel = :channel "
          + "and h.targetItemId in :itemIds and h.until > :now order by h.targetItemId, h.id")
  List<StockHold> lockChannelHolds(
      UUID storeId, SalesChannel channel, Collection<UUID> itemIds, Instant now);

  @Query(
      "select h from StockHold h where h.storeId = :storeId and h.until > :now "
          + "and h.channel is not null order by h.orderId, h.targetItemId, h.id")
  List<StockHold> activeChannelHolds(UUID storeId, Instant now);

  @Query(
      "select new vn.omnistock.stock.internal.StockHoldRepository$Held(h.stockItemId, sum(h.quantity)) "
          + "from StockHold h where h.storeId = :storeId and h.stockItemId in :stockItemIds "
          + "and h.until > :now and (h.channel is null or h.channel <> :channel) "
          + "group by h.stockItemId")
  List<Held> heldExceptChannel(
      UUID storeId, Collection<UUID> stockItemIds, Instant now, SalesChannel channel);

  @Query(
      """
      select new vn.omnistock.stock.internal.StockHoldRepository$Held(
        h.stockItemId, sum(h.quantity))
      from StockHold h
      where h.storeId = :storeId and h.stockItemId in :stockItemIds and h.until > :now
      group by h.stockItemId\
      """)
  List<Held> held(UUID storeId, Collection<UUID> stockItemIds, Instant now);
}

interface ChannelStockBufferRepository
    extends JpaRepository<ChannelStockBuffer, ChannelStockBuffer.Key> {}

interface StockLevelRepository extends JpaRepository<StockLevel, StockLevel.Key> {
  interface Balance {
    UUID getStockItemId();

    long getOnHand();

    @Nullable Long getUnitCost();
  }

  List<StockLevel> findAllByIdStoreId(UUID storeId);

  /**
   * Cộng dồn vào tồn rồi trả số mới. Các dòng bị khóa theo thứ tự ID tới lúc commit; cộng 0 để chỉ
   * khóa và đọc.
   */
  @Query(
      nativeQuery = true,
      value =
          """
          insert into stock_level (tenant_id, store_id, stock_item_id, on_hand)
          select current_tenant_id(), :storeId, change.id, change.quantity
          from unnest(cast(:ids as uuid[]), cast(:changes as bigint[])) as change (id, quantity)
          order by change.id
          on conflict (tenant_id, store_id, stock_item_id)
            do update set on_hand = stock_level.on_hand + excluded.on_hand
          returning stock_item_id as "stockItemId", on_hand as "onHand",
            unit_cost as "unitCost"\
          """)
  List<Balance> add(UUID storeId, UUID[] ids, Long[] changes);

  /**
   * Giá vốn bình quân mới, theo phần nghìn đồng. Các dòng tồn phải đang bị khóa. {@code before} có
   * phần tử null thì phần hàng của phiếu đang được tính theo giá bình quân hiện tại.
   */
  @Modifying
  @Query(
      nativeQuery = true,
      value =
          """
          update stock_level l set unit_cost = case
            when l.on_hand <= 0 or l.unit_cost is null then round(b.amount * 1000.0 / b.quantity)
            else greatest(0, round(l.unit_cost + least(l.on_hand, b.quantity)
              * (b.amount * 1000.0 / b.quantity
                 - coalesce(b.before * 1000.0 / b.quantity, l.unit_cost)) / l.on_hand))
            end
          from unnest(cast(:ids as uuid[]), cast(:quantities as bigint[]),
            cast(:amounts as bigint[]), cast(:before as bigint[]))
            as b (id, quantity, amount, before)
          where l.tenant_id = current_tenant_id() and l.store_id = :storeId
            and l.stock_item_id = b.id\
          """)
  void reprice(
      UUID storeId, UUID[] ids, Long[] quantities, Long[] amounts, @Nullable Long[] before);

  /**
   * Bình quân lại khi {@code quantities} vừa được cộng vào tồn với giá {@code costs}, phần nghìn
   * đồng. Các dòng tồn phải đang bị khóa. Hàng tới chưa biết giá thì giữ giá đang có.
   */
  @Modifying
  @Query(
      nativeQuery = true,
      value =
          """
          update stock_level l set unit_cost = case
            when l.on_hand <= 0 or l.unit_cost is null then b.cost
            else round(l.unit_cost
              + least(l.on_hand, b.quantity) * cast(b.cost - l.unit_cost as numeric) / l.on_hand)
            end
          from unnest(cast(:ids as uuid[]), cast(:quantities as bigint[]),
            cast(:costs as bigint[])) as b (id, quantity, cost)
          where l.tenant_id = current_tenant_id() and l.store_id = :storeId
            and l.stock_item_id = b.id and b.quantity > 0 and b.cost is not null\
          """)
  void blend(UUID storeId, UUID[] ids, Long[] quantities, @Nullable Long[] costs);
}

interface StockEntryRepository extends JpaRepository<StockEntry, Long> {
  /** {@code cost}: phần nghìn đồng, cùng dấu với số lượng; trống khi không dòng nào biết giá. */
  record KindTotal(UUID stockItemId, StockEntry.Kind kind, long quantity, @Nullable Long cost) {}

  /** Giá vốn vật tư của {@code portions} phần đã bán, phần nghìn đồng. */
  record PortionCost(UUID itemId, long cost, long portions) {}

  /** Bỏ những lần bán mà có vật tư lúc đó chưa biết giá. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$PortionCost(
        p.item, cast(sum(p.cost) as Long), cast(sum(p.portions) as Long))
      from (
        select e.menuItemId as item, e.sourceId as source, e.sourceLine as line,
          max(e.portions) as portions, sum(-e.quantity * e.unitCost) as cost,
          count(e.id) - count(e.unitCost) as unknown
        from StockEntry e
        where e.storeId = :storeId and e.businessDate between :from and :to
          and e.kind = SOLD and e.menuItemId is not null
        group by e.menuItemId, e.sourceId, e.sourceLine) p
      where p.unknown = 0
      group by p.item\
      """)
  List<PortionCost> portionCosts(UUID storeId, LocalDate from, LocalDate to);

  /** Giá vốn, phần nghìn đồng, của hàng khách trả mà bán lại được. */
  @Query(
      """
      select coalesce(cast(sum(e.quantity * e.unitCost) as Long), 0L) from StockEntry e
      where e.storeId = :storeId and e.businessDate between :from and :to
        and e.kind = SALE_RETURNED and not exists (
          select 1 from StockEntry w where w.sourceId = e.sourceId and w.sourceLine = e.sourceLine
            and w.stockItemId = e.stockItemId and w.kind = WRITTEN_OFF)\
      """)
  long returnedCost(UUID storeId, LocalDate from, LocalDate to);

  List<StockEntry> findAllBySourceIdAndSourceLineAndKind(
      UUID sourceId, int sourceLine, StockEntry.Kind kind);

  List<StockEntry> findAllByStoreIdAndStockItemIdAndIdLessThanOrderByIdDesc(
      UUID storeId, UUID stockItemId, long before, Limit limit);

  /** Tổng các dòng từ {@code from} trở đi, để biết còn bao nhiêu ngay trước đó. */
  @Query(
      """
      select coalesce(sum(e.quantity), 0) from StockEntry e
      where e.storeId = :storeId and e.stockItemId = :stockItemId and e.id >= :from\
      """)
  long sumFrom(UUID storeId, UUID stockItemId, long from);

  @Query(
      """
      select count(e) > 0 from StockEntry e
      where e.storeId = :storeId and e.stockItemId in :ids and e.kind = COUNTED and e.at > :since\
      """)
  boolean countedSince(UUID storeId, Collection<UUID> ids, Instant since);

  /** {@code quantity} âm là mất, dương là đếm thừa. */
  record DocumentLoss(UUID stockItemId, long quantity, UUID createdBy, UUID decidedBy) {}

  /** Nối với phiếu nên hàng khách trả bị hỏng, cũng ghi {@code WRITTEN_OFF}, không lọt vào. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$DocumentLoss(
        e.stockItemId, e.quantity, d.createdBy, d.decidedBy)
      from StockEntry e join StockDocument d on d.id = e.sourceId
      where e.storeId = :storeId and e.stockItemId in :ids and e.businessDate >= :from
        and e.kind in (WRITTEN_OFF, COUNTED)
      order by e.id\
      """)
  List<DocumentLoss> documentLosses(UUID storeId, Collection<UUID> ids, LocalDate from);

  /** {@code cost}: phần nghìn đồng, trống khi không dòng nào biết giá. */
  interface Costed {
    @Nullable Long cost();

    /** Số dòng chưa biết giá. */
    long unpriced();
  }

  /** {@code quantity} dương là số đã mất. */
  record DeclaredLoss(
      UUID userId, UUID stockItemId, long quantity, @Nullable Long cost, long unpriced)
      implements Costed {}

  record UnassignedLoss(UUID stockItemId, @Nullable Long cost, long unpriced) implements Costed {}

  record Slips(UUID userId, long count, long withoutPhoto) {}

  /**
   * Hàng khai hỏng, mất trên phiếu xuất. Nối với phiếu nên hàng khách trả bị hỏng không lọt vào.
   */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$DeclaredLoss(
        d.createdBy, e.stockItemId, -sum(e.quantity),
        cast(sum(-e.quantity * e.unitCost) as Long), count(e.id) - count(e.unitCost))
      from StockEntry e join StockDocument d on d.id = e.sourceId
      where e.storeId = :storeId and e.businessDate between :from and :to and e.kind = WRITTEN_OFF
      group by d.createdBy, e.stockItemId\
      """)
  List<DeclaredLoss> declaredLosses(UUID storeId, LocalDate from, LocalDate to);

  /** Hàng báo mất thì không có gì để chụp. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$Slips(
        d.createdBy, count(distinct d.id),
        count(distinct case when d.photoId is null and d.reason <> LOST then d.id end))
      from StockEntry e join StockDocument d on d.id = e.sourceId
      where e.storeId = :storeId and e.businessDate between :from and :to and e.kind = WRITTEN_OFF
      group by d.createdBy\
      """)
  List<Slips> slips(UUID storeId, LocalDate from, LocalDate to);

  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$UnassignedLoss(
        e.stockItemId, cast(sum(-e.quantity * e.unitCost) as Long),
        count(e.id) - count(e.unitCost))
      from StockEntry e
      where e.storeId = :storeId and e.businessDate between :from and :to
        and e.kind in (COUNTED, TRANSFER_GAP) and e.quantity < 0
      group by e.stockItemId\
      """)
  List<UnassignedLoss> shortages(UUID storeId, LocalDate from, LocalDate to);

  /** Hàng khách trả bị hỏng. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$UnassignedLoss(
        e.stockItemId, cast(sum(-e.quantity * e.unitCost) as Long),
        count(e.id) - count(e.unitCost))
      from StockEntry e
      where e.storeId = :storeId and e.businessDate between :from and :to
        and e.kind = WRITTEN_OFF
        and not exists (select 1 from StockDocument d where d.id = e.sourceId)
      group by e.stockItemId\
      """)
  List<UnassignedLoss> lossesWithoutDocument(UUID storeId, LocalDate from, LocalDate to);

  record Sale(UUID stockItemId, long quantity, long portions) {}

  /** Đã trừ phần mặt hàng bị hủy và hàng khách trả. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$Sale(
        e.stockItemId, -sum(e.quantity),
        sum(case when e.kind = SOLD then e.portions else -e.portions end))
      from StockEntry e
      where e.storeId = :storeId and e.stockItemId in :ids and e.businessDate >= :from
        and e.kind in (SOLD, SALE_CANCELLED, SALE_RETURNED)
      group by e.stockItemId\
      """)
  List<Sale> sales(UUID storeId, Collection<UUID> ids, LocalDate from);

  @Query(
      """
      select new vn.omnistock.stock.internal.StockEntryRepository$KindTotal(
        e.stockItemId, e.kind, sum(e.quantity), cast(sum(e.quantity * e.unitCost) as Long))
      from StockEntry e
      where e.storeId = :storeId and e.businessDate between :from and :to
      group by e.stockItemId, e.kind\
      """)
  List<KindTotal> totals(UUID storeId, LocalDate from, LocalDate to);
}

interface StockDocumentRepository extends JpaRepository<StockDocument, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select d from StockDocument d where d.id = :id and d.storeId = :storeId")
  Optional<StockDocument> lock(UUID id, UUID storeId);

  boolean existsByPhotoIdAndStatusNot(UUID photoId, ApprovalStatus status);

  List<StockDocument> findAllByStoreIdAndStatusOrderByCreatedAtAscIdAsc(
      UUID storeId, ApprovalStatus status);

  Window<StockDocument> findAllByStoreIdOrderByCreatedAtDescIdDesc(
      UUID storeId, ScrollPosition after, Limit limit);

  /** Những phiếu tạo nên số hao hụt của một người, theo ngày phiếu có hiệu lực. */
  @Query(
      """
      select d from StockDocument d
      where d.storeId = :storeId and d.createdBy = :createdBy and d.id in (
        select e.sourceId from StockEntry e
        where e.storeId = :storeId and e.businessDate between :from and :to
          and e.kind = WRITTEN_OFF)
      order by d.createdAt desc, d.id desc\
      """)
  List<StockDocument> declaredLosses(
      UUID storeId, UUID createdBy, LocalDate from, LocalDate to, Limit limit);

  Window<StockDocument> findAllByStoreIdAndCreatedByOrderByCreatedAtDescIdDesc(
      UUID storeId, UUID createdBy, ScrollPosition after, Limit limit);
}

interface StockTransferRepository extends JpaRepository<StockTransfer, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select t from StockTransfer t where t.id = :id")
  Optional<StockTransfer> lock(UUID id);

  @Query(
      """
      select t from StockTransfer t
      where (t.fromStoreId = :storeId or t.toStoreId = :storeId)
      order by case when t.status = SENT then 0 else 1 end, t.sentAt desc, t.id desc\
      """)
  List<StockTransfer> latest(UUID storeId, Limit limit);

  /** Trang sau của {@link #latest}, tính từ một phiếu đã hiện. */
  @Query(
      """
      select t from StockTransfer t
      where (t.fromStoreId = :storeId or t.toStoreId = :storeId)
        and (t.sentAt < :sentAt or (t.sentAt = :sentAt and t.id < :id)
          or (:open = true and t.status <> SENT))
        and (:open = true or t.status <> SENT)
      order by case when t.status = SENT then 0 else 1 end, t.sentAt desc, t.id desc\
      """)
  List<StockTransfer> older(UUID storeId, boolean open, Instant sentAt, UUID id, Limit limit);
}

interface StockBatchRepository extends JpaRepository<StockBatch, UUID> {
  @Query("select b.stockItemId from StockBatch b where b.id = :id and b.storeId = :storeId")
  Optional<UUID> itemOf(UUID id, UUID storeId);

  /** Các đợt chưa hết ở lần chốt trước, hạn xa nhất đứng trước. Tồn phải đang bị khóa. */
  @Query(
      """
      select b from StockBatch b
      where b.storeId = :storeId and b.stockItemId in :ids and b.removedAt is null
        and b.remaining > 0
      order by b.expiresOn desc, b.id desc\
      """)
  List<StockBatch> open(UUID storeId, Collection<UUID> ids);

  record Remaining(
      UUID id, UUID stockItemId, LocalDate expiresOn, @Nullable String lot, long quantity) {}

  /**
   * Chia tồn cho các đợt có hạn xa nhất trước, tức là coi như đợt gần hết hạn đã ra trước. Đợt
   * không được chia gì là đã hết. {@code upTo}: tổng số của đợt này và mọi đợt có hạn xa hơn.
   */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockBatchRepository$Remaining(
        b.id, b.item, b.expiresOn, b.lot, least(b.quantity, l.onHand - b.upTo + b.quantity))
      from (
        select x.id as id, x.stockItemId as item, x.expiresOn as expiresOn, x.lot as lot,
          x.remaining as quantity, sum(x.remaining) over (
            partition by x.stockItemId order by x.expiresOn desc, x.id desc) as upTo
        from StockBatch x
        where x.storeId = :storeId and x.removedAt is null and x.remaining > 0) b
      join StockLevel l on l.id.stockItemId = b.item and l.id.storeId = :storeId
      join StockItem i on i.id = b.item
      where i.tracksExpiry = true and l.onHand - b.upTo + b.quantity > 0
      order by b.expiresOn, i.name, b.id\
      """)
  List<Remaining> remaining(UUID storeId, Limit limit);

  /** Mọi đợt có số lô chứa {@code lot}, kể cả đợt đã hết hay đã bỏ; vào kho sau đứng trước. */
  @Query(
      """
      select b from StockBatch b
      where b.lot is not null and locate(:lot, b.lot) > 0 and b.storeId in :storeIds
      order by b.notedAt desc, b.id\
      """)
  List<StockBatch> withLot(String lot, Collection<UUID> storeIds, Limit limit);

  record Left(UUID id, long quantity) {}

  /** Như {@link #remaining}, cho vài mặt hàng ở nhiều cửa hàng. Đợt vắng mặt là đã hết. */
  @Query(
      """
      select new vn.omnistock.stock.internal.StockBatchRepository$Left(
        b.id, least(b.quantity, l.onHand - b.upTo + b.quantity))
      from (
        select x.id as id, x.storeId as store, x.stockItemId as item, x.remaining as quantity,
          sum(x.remaining) over (
            partition by x.storeId, x.stockItemId order by x.expiresOn desc, x.id desc) as upTo
        from StockBatch x
        where x.storeId in :storeIds and x.stockItemId in :itemIds
          and x.removedAt is null and x.remaining > 0) b
      join StockLevel l on l.id.stockItemId = b.item and l.id.storeId = b.store
      where l.onHand - b.upTo + b.quantity > 0\
      """)
  List<Left> left(Collection<UUID> storeIds, Collection<UUID> itemIds);
}
