package vn.omnistock.catalog.internal;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.catalog.SalesChannel;

interface CategoryRepository extends JpaRepository<Category, UUID> {
  long countByIdIn(Collection<UUID> ids);

  record Named(UUID id, String name) {}

  @Query(
      """
      select new vn.omnistock.catalog.internal.CategoryRepository$Named(c.id, c.name)
      from Category c where c.id in :ids\
      """)
  List<Named> findNames(Collection<UUID> ids);
}

interface OptionGroupRepository extends JpaRepository<OptionGroup, UUID> {}

interface OptionRepository extends JpaRepository<Option, UUID> {}

interface ItemRepository extends JpaRepository<Item, UUID> {
  long countByIdIn(Collection<UUID> ids);

  @Query("select i.id from Item i where i.categoryId in :categoryIds")
  List<UUID> findIdsIn(Collection<UUID> categoryIds);

  record Placed(UUID id, String name, UUID categoryId) {}

  @Query(
      """
      select new vn.omnistock.catalog.internal.ItemRepository$Placed(i.id, i.name, i.categoryId)
      from Item i where i.id in :ids\
      """)
  List<Placed> findPlaces(Collection<UUID> ids);

  record CodedItem(String code, UUID itemId) {}

  List<Item> findAllByProductId(UUID productId);

  @Query(
      nativeQuery = true,
      value =
          """
          select count(*) from pg_advisory_xact_lock(
            hashtextextended('goods:' || current_tenant_id(), 0))\
          """)
  long lockGoods();

  @Query("select distinct i from Item i join i.barcodes b where b in :codes")
  List<Item> findAllByBarcodes(Collection<String> codes);

  @Query(
      """
      select new vn.omnistock.catalog.internal.ItemRepository$CodedItem(b, i.id)
      from Item i join i.barcodes b order by b\
      """)
  List<CodedItem> findCodes();

  @Query(
      """
      select new vn.omnistock.catalog.internal.ItemRepository$CodedItem(b, i.id)
      from Item i join i.barcodes b where b in :codes\
      """)
  List<CodedItem> findCodes(Collection<String> codes);

  @Query(
      """
      select new vn.omnistock.catalog.MenuDirectory$Pack(i.id, i.unit)
      from Item i where i.packOf is not null and i.active = true\
      """)
  List<MenuDirectory.Pack> findPacks();

  record PartOf(UUID comboId, UUID itemId, int quantity) {}

  @Query(
      """
      select new vn.omnistock.catalog.internal.ItemRepository$PartOf(i.id, p.partId, p.quantity)
      from Item i join i.parts p\
      """)
  List<PartOf> findParts();

  @Query("select i.name from Item i join i.parts p where p.partId = :itemId order by i.name")
  List<String> findCombosWith(UUID itemId);
}

interface ProductRepository extends JpaRepository<Product, UUID> {}

interface StoreItemRepository extends JpaRepository<StoreItem, StoreItem.Key> {
  List<StoreItem> findAllByIdStoreId(UUID storeId);
}

interface StoreOptionRepository extends JpaRepository<StoreOption, StoreOption.Key> {
  List<StoreOption> findAllByIdStoreId(UUID storeId);
}

interface PriceChangeRepository extends JpaRepository<PriceChange, Long> {
  List<PriceChange> findTop100ByItemIdOrderByIdDesc(UUID itemId);
}

interface PriceGroupRepository extends JpaRepository<PriceGroup, UUID> {
  List<PriceGroup> findAllByActiveTrueOrderByName();

  Optional<PriceGroup> findByIdAndActiveTrue(UUID id);

  boolean existsByActiveTrueAndNameIgnoreCaseAndIdNot(String name, UUID id);

  long countByActiveTrueAndIdNot(UUID id);
}

interface BuffetPlanRepository extends JpaRepository<BuffetPlan, UUID> {
  List<BuffetPlan> findAllByActiveTrueOrderByNameAscIdAsc();

  long countByActiveTrueAndIdNot(UUID id);

  boolean existsByIdIn(Collection<UUID> ids);
}

interface BuffetTicketRepository extends JpaRepository<BuffetTicket, UUID> {
  List<BuffetTicket> findAllByPlanId(UUID planId);

  boolean existsByItemIdIn(Collection<UUID> itemIds);
}

interface PriceScheduleRepository extends JpaRepository<PriceSchedule, UUID> {
  List<PriceSchedule> findAllByActiveTrueAndTableTimeFalseOrderByCreatedAtDescIdDesc();

  List<PriceSchedule> findAllByActiveTrueAndTableTimeTrueOrderByCreatedAtDescIdDesc();

  long countByActiveTrueAndIdNot(UUID id);
}

interface ChannelPriceRepository extends JpaRepository<ChannelPrice, ChannelPrice.Key> {
  List<ChannelPrice> findAllByListedFalse();

  List<ChannelPrice> findAllByIdItemIdIn(Collection<UUID> itemIds);
}

interface StoreChannelPriceRepository
    extends JpaRepository<StoreChannelPrice, StoreChannelPrice.Key> {
  List<StoreChannelPrice> findAllByIdStoreId(UUID storeId);

  List<StoreChannelPrice> findAllByListedNotNull();

  List<StoreChannelPrice> findAllByIdStoreIdAndIdItemIdIn(UUID storeId, Collection<UUID> itemIds);
}

interface ChannelItemRepository extends JpaRepository<ChannelItem, ChannelItem.Key> {
  List<ChannelItem> findAllByIdChannel(SalesChannel channel);

  List<ChannelItem> findAllByIdChannelAndIdCodeIn(SalesChannel channel, Collection<String> codes);
}
