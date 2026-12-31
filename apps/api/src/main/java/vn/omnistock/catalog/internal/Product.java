package vn.omnistock.catalog.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Gom các biến thể của một hàng hóa. Giá, mã vạch, tồn nằm ở từng biến thể, là một {@link Item}.
 */
@Entity
@Table(name = "menu_product")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Product extends VersionedEntity {
  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  private UUID categoryId;
  private String name;
  private @Nullable String description;
  private @Nullable UUID photoId;
  private int position;
  private boolean active;
  private String unit;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<String> axes;

  private Instant updatedAt;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  Product(UUID id) {
    this.id = id;
  }

  /** Luôn đổi {@code updatedAt}: chỉ sửa giá một biến thể cũng phải lên phiên bản. */
  void apply(Menu.ProductView wanted) {
    categoryId = wanted.categoryId();
    name = wanted.name();
    description = wanted.description();
    photoId = wanted.photoId();
    position = wanted.position();
    active = wanted.active();
    unit = wanted.unit();
    axes = List.copyOf(wanted.axes());
    updatedAt = Instant.now();
  }

  /** Giá sỉ và bảo hành nằm ở từng biến thể, luôn giống nhau. */
  Menu.ProductView view(
      List<Menu.VariantView> variants,
      List<Menu.QuantityPrice> tiers,
      @Nullable Integer warrantyMonths) {
    return new Menu.ProductView(
        id,
        categoryId,
        name,
        description,
        photoId,
        position,
        active,
        unit,
        List.copyOf(axes),
        variants,
        tiers,
        warrantyMonths,
        version());
  }
}
