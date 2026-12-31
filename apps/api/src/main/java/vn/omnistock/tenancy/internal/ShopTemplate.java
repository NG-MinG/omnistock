package vn.omnistock.tenancy.internal;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.VersionedEntity;

/** Mẫu cửa hàng của một đại lý. Quy tắc: docs/specs/PAR-4. */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class ShopTemplate extends VersionedEntity {
  static final int MAX_ITEMS = 300;

  record TemplateItem(
      @NotBlank @Size(max = 200) String name,
      @NotNull @Min(0) @Max(1_000_000_000) Long price,
      @NotBlank @Size(max = 20) String unit) {}

  record TemplateGroup(
      @NotBlank @Size(max = 100) String name,
      @NotNull @Size(max = MAX_ITEMS) List<@NotNull @Valid TemplateItem> items) {}

  record TemplateLevel(@NotNull Setting name, @NotNull Long value) {}

  record TemplateContent(
      @NotNull @Size(max = 40) List<@NotNull @Valid TemplateGroup> groups,
      @NotNull @Size(max = 50) List<@NotNull @Valid TemplateLevel> levels) {
    @JsonIgnore
    @AssertTrue(message = "mỗi mẫu tối đa 300 mặt hàng")
    boolean isWithinLimits() {
      return groups == null
          || groups.contains(null)
          || groups.stream().mapToInt(g -> g.items() == null ? 0 : g.items().size()).sum()
              <= MAX_ITEMS;
    }

    TemplateContent cleaned() {
      return new TemplateContent(
          groups.stream()
              .map(g ->
                  new TemplateGroup(
                      g.name().strip(),
                      g.items().stream()
                          .map(d -> new TemplateItem(d.name().strip(), d.price(), d.unit().strip()))
                          .toList()))
              .toList(),
          List.copyOf(levels));
    }
  }

  /** {@code version}: bản người gửi đang sửa; tạo mới thì trống. */
  record TemplateView(
      UUID id,
      @NotBlank @Size(max = 100) String name,
      @NotNull BusinessLine line,
      @NotNull Boolean active,
      @NotNull @Valid TemplateContent content,
      @Nullable Integer version) {
    TemplateView cleaned(UUID id, @Nullable Integer version) {
      return new TemplateView(id, name.strip(), line, active, content.cleaned(), version);
    }
  }

  @Id private UUID id;
  private String name;

  @Enumerated(EnumType.STRING)
  @Column(name = "business_line")
  private BusinessLine line;

  private boolean active;

  @JdbcTypeCode(SqlTypes.JSON)
  private TemplateContent content;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  ShopTemplate(UUID id) {
    this.id = id;
  }

  void apply(TemplateView wanted) {
    name = wanted.name();
    line = wanted.line();
    active = wanted.active();
    content = wanted.content();
  }

  TemplateView view() {
    return new TemplateView(id, name, line, active, content, version());
  }
}
