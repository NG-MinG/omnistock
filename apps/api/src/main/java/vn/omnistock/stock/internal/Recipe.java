package vn.omnistock.stock.internal;

import jakarta.persistence.CollectionTable;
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
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Định lượng cho một phần của mặt hàng hoặc một lần chọn tùy chọn; ID là của chính mặt hàng, tùy
 * chọn đó.
 */
@Entity
@DynamicUpdate
@Table(name = "stock_recipe")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Recipe extends VersionedEntity {
  enum Target {
    ITEM,
    OPTION
  }

  @Embeddable
  record Ingredient(UUID stockItemId, long quantity) {}

  /** {@code otherCost}: chi phí nhỏ mỗi phần do cửa hàng tự ước lượng, như rau thơm, ga, hộp. */
  record RecipeView(
      UUID id, Target target, List<Ingredient> lines, long otherCost, @Nullable Integer version) {}

  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  @Enumerated(EnumType.STRING)
  @Getter(AccessLevel.PACKAGE)
  private Target target;

  @Getter(AccessLevel.PACKAGE)
  private long otherCost;

  private Instant updatedAt;

  @ElementCollection
  @CollectionTable(name = "stock_recipe_line", joinColumns = @JoinColumn(name = "recipe_id"))
  @OrderColumn(name = "position")
  private List<Ingredient> lines = new ArrayList<>();

  Recipe(UUID id, Target target, List<Ingredient> wanted, long otherCost) {
    this.id = id;
    this.target = target;
    this.otherCost = otherCost;
    lines.addAll(wanted);
    updatedAt = Instant.now();
  }

  void change(List<Ingredient> wanted, long otherCost) {
    this.otherCost = otherCost;
    lines.clear();
    lines.addAll(wanted);
    updatedAt = Instant.now();
  }

  List<Ingredient> lines() {
    return List.copyOf(lines);
  }

  RecipeView view() {
    return new RecipeView(id, target, lines(), otherCost, version());
  }
}
