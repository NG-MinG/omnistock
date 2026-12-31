package vn.omnistock.catalog.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.GoodsSaved;
import vn.omnistock.catalog.Measure;
import vn.omnistock.tenancy.VersionedEntity;

/** Trỏ tới nhóm món và nhóm tùy chọn bằng ID; khóa ngoại trong database bảo đảm chúng có thật. */
@Entity
@Table(name = "menu_item")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Item extends VersionedEntity implements Editable<Menu.ItemView> {
  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  private UUID categoryId;

  @Getter(AccessLevel.PACKAGE)
  private String name;

  private @Nullable String description;
  private @Nullable UUID photoId;

  @Getter(AccessLevel.PACKAGE)
  private long price;

  @Getter(AccessLevel.PACKAGE)
  private int position;

  @Getter(AccessLevel.PACKAGE)
  private boolean active;

  /** Bán nguyên món, không qua bếp. */
  @Getter(AccessLevel.PACKAGE)
  private boolean goods;

  /** Là {@code goods} nhưng không có tồn (docs/specs/CAT-9). */
  @Getter(AccessLevel.PACKAGE)
  private boolean service;

  /** Đơn vị bán, chỉ hàng hóa mới có. */
  private @Nullable String unit;

  private @Nullable UUID packOf;
  private @Nullable Integer packSize;

  /** Trống: không ghi serial (docs/specs/INV-11). */
  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer warrantyMonths;

  /** Có thì giá là cho một kg, mét, lít (docs/specs/CAT-12). */
  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private @Nullable Measure measure;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable UUID productId;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private @Nullable List<String> variantValues;

  @Getter(AccessLevel.PACKAGE)
  private @Nullable Integer variantPosition;

  private Instant updatedAt;

  @ElementCollection
  @CollectionTable(name = "menu_item_option_group", joinColumns = @JoinColumn(name = "item_id"))
  @OrderColumn(name = "position")
  @Column(name = "group_id")
  private List<UUID> optionGroupIds = new ArrayList<>();

  @ElementCollection
  @CollectionTable(name = "menu_barcode", joinColumns = @JoinColumn(name = "item_id"))
  @OrderColumn(name = "position")
  @Column(name = "code")
  private List<String> barcodes = new ArrayList<>();

  @Embeddable
  record Tier(int fromQuantity, long price) {}

  @ElementCollection
  @CollectionTable(name = "menu_item_tier", joinColumns = @JoinColumn(name = "item_id"))
  @OrderColumn(name = "position")
  private List<Tier> tiers = new ArrayList<>();

  @Embeddable
  record Part(UUID partId, int quantity) {}

  @ElementCollection
  @CollectionTable(name = "menu_item_part", joinColumns = @JoinColumn(name = "item_id"))
  @OrderColumn(name = "position")
  private List<Part> parts = new ArrayList<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  Item(UUID id) {
    this.id = id;
  }

  @Override
  public Menu.ItemView view() {
    return new Menu.ItemView(
        id,
        categoryId,
        name,
        description,
        price,
        position,
        active,
        List.copyOf(optionGroupIds),
        photoId,
        unit == null
            ? null
            : new Menu.Goods(
                unit, List.copyOf(barcodes), packView(), service, tierViews(), warrantyMonths),
        productId,
        partViews(),
        measure,
        version());
  }

  private Menu.@Nullable Pack packView() {
    return packOf == null || packSize == null ? null : new Menu.Pack(packOf, packSize);
  }

  List<Menu.QuantityPrice> tierViews() {
    return tiers.stream().map(t -> new Menu.QuantityPrice(t.fromQuantity(), t.price())).toList();
  }

  private List<Menu.Part> partViews() {
    return parts.stream().map(p -> new Menu.Part(p.partId(), p.quantity())).toList();
  }

  boolean combo() {
    return !parts.isEmpty();
  }

  boolean pack() {
    return packOf != null;
  }

  List<UUID> optionGroupIds() {
    return List.copyOf(optionGroupIds);
  }

  boolean singleGoods() {
    return goods && !service && packOf == null && measure == null;
  }

  List<String> variantValues() {
    return variantValues == null ? List.of() : List.copyOf(variantValues);
  }

  Menu.VariantView variantView() {
    return new Menu.VariantView(id, variantValues(), price, List.copyOf(barcodes), active);
  }

  GoodsSaved.Goods forStock() {
    return new GoodsSaved.Goods(
        id,
        name,
        measure == null ? Objects.requireNonNull(unit) : measure.stockUnit(),
        photoId,
        packOf,
        packSize == null ? 1 : packSize,
        measure == null ? 1 : Measure.PER_UNIT);
  }

  /** Biến thể của sản phẩm. Tên bán ghép từ tên sản phẩm và các giá trị. */
  void apply(Menu.ProductView product, Menu.VariantView variant, int order) {
    apply(
        new Menu.ItemView(
            id,
            product.categoryId(),
            product.name() + " (" + String.join(", ", variant.values()) + ")",
            product.description(),
            variant.price(),
            product.position(),
            variant.active(),
            List.of(),
            product.photoId(),
            new Menu.Goods(
                product.unit(),
                variant.barcodes(),
                null,
                false,
                product.tiers(),
                product.warrantyMonths()),
            product.id(),
            List.of(),
            null,
            null));
    productId = product.id();
    variantValues = List.copyOf(variant.values());
    variantPosition = order;
  }

  @Override
  public void apply(Menu.ItemView wanted) {
    categoryId = wanted.categoryId();
    name = wanted.name();
    description = wanted.description();
    photoId = wanted.photoId();
    price = wanted.price();
    position = wanted.position();
    active = wanted.active();
    measure = wanted.measure();
    updatedAt = Instant.now();
    if (!optionGroupIds.equals(wanted.optionGroupIds())) {
      optionGroupIds.clear();
      optionGroupIds.addAll(wanted.optionGroupIds());
    }
    var wantedParts = Objects.requireNonNullElse(wanted.parts(), List.<Menu.Part>of());
    if (!partViews().equals(wantedParts)) {
      parts.clear();
      wantedParts.forEach(p -> parts.add(new Part(p.itemId(), p.quantity())));
    }
    var wantedGoods = wanted.goods();
    goods = wantedGoods != null;
    service = wantedGoods != null && wantedGoods.serves();
    var wantedTiers =
        wantedGoods == null
            ? List.<Menu.QuantityPrice>of()
            : Objects.requireNonNullElse(wantedGoods.tiers(), List.<Menu.QuantityPrice>of());
    if (!tierViews().equals(wantedTiers)) {
      tiers.clear();
      wantedTiers.forEach(t -> tiers.add(new Tier(t.from(), t.price())));
    }
    unit = wantedGoods == null ? null : wantedGoods.unit();
    warrantyMonths = wantedGoods == null ? null : wantedGoods.warrantyMonths();
    var pack = wantedGoods == null ? null : wantedGoods.pack();
    packOf = pack == null ? null : pack.itemId();
    packSize = pack == null ? null : pack.size();
    var codes = wantedGoods == null ? List.<String>of() : wantedGoods.barcodes();
    if (!barcodes.equals(codes)) {
      barcodes.clear();
      barcodes.addAll(codes);
    }
  }
}
