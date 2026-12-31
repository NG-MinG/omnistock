package vn.omnistock.catalog;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/** Cho module khác hỏi món, tùy chọn có thật không mà không đọc bảng của catalog. */
public interface MenuDirectory {
  record Barcode(String code, UUID itemId) {}

  /** Hàng bán theo thùng, hộp; trừ bao nhiêu trong kho là việc của định lượng. */
  record Pack(UUID itemId, String unit) {}

  record Part(UUID itemId, int quantity) {}

  boolean hasItem(UUID itemId);

  boolean hasItems(Set<UUID> itemIds);

  boolean hasCategories(Set<UUID> categoryIds);

  /** Mọi món của các nhóm này, kể cả món ngừng bán. */
  List<UUID> itemsIn(Set<UUID> categoryIds);

  /** Nhóm hiện tại của từng món, kể cả món ngừng bán. */
  Map<UUID, UUID> categoriesOf(Set<UUID> itemIds);

  /** Tên hiện tại của món, nhóm; mã lạ thì bỏ qua. */
  Map<UUID, String> names(Set<UUID> itemIds, Set<UUID> categoryIds);

  /** Mọi mã vạch, kể cả của hàng ngừng bán: hàng đó có thể còn trong kho. */
  List<Barcode> barcodes();

  /** Hàng bán theo thùng, hộp đang bán. */
  List<Pack> packs();

  /** Hàng đang mang mã này, kể cả hàng ngừng bán. */
  Optional<UUID> itemWithBarcode(String code);

  /** Tên hiện tại của các loại vé buffet. */
  Map<UUID, String> planNames(Set<UUID> planIds);

  boolean hasOption(UUID optionId);

  /** Mọi combo và các món bên trong, theo thực đơn hiện tại. */
  Map<UUID, List<Part>> combos();
}
