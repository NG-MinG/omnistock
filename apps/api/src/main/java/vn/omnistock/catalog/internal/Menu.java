package vn.omnistock.catalog.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.Measure;
import vn.omnistock.catalog.SalesChannel;

/**
 * Bản đầy đủ để sửa. Số bắt buộc dùng kiểu có thể null: thiếu trường phải bị từ chối, không được
 * hiểu thành 0 đồng. {@code version} là phiên bản người gửi đang sửa; tạo mới thì bỏ trống.
 */
record Menu(
    List<CategoryView> categories,
    List<OptionGroupView> optionGroups,
    List<ItemView> items,
    List<ProductView> products) {
  static final long MAX_PRICE = 1_000_000_000;
  static final int MAX_BARCODES = 5;
  static final int MAX_TIERS = 5;
  static final int MAX_WARRANTY = 120;
  static final String CLOCK = "([01][0-9]|2[0-3]):[0-5][0-9]";
  static final String NOT_A_CLOCK = "giờ viết dạng 06:30";
  static final String TIERS_MIXED_UP = "giá sỉ: số lượng phải tăng dần, giá phải giảm dần";
  static final String BARCODE = "[!-~]{3,48}";
  static final String NOT_A_BARCODE = "mã vạch cần 3 đến 48 chữ số, chữ cái không dấu";

  /** {@code days}: 1 là thứ Hai, 7 là Chủ nhật. {@code to} trước {@code from} là bán qua đêm. */
  record Hours(
      @NotNull @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String from,
      @NotNull @Pattern(regexp = CLOCK, message = NOT_A_CLOCK) String to,
      @NotNull @Size(min = 1, max = 7, message = "chọn ít nhất một ngày")
          List<@NotNull @Min(1) @Max(7) Integer> days) {
    @AssertTrue(message = "giờ kết thúc phải khác giờ bắt đầu")
    boolean isRange() {
      return from == null || !from.equals(to);
    }

    Hours normalized() {
      return new Hours(from, to, days.stream().distinct().sorted().toList());
    }

    boolean contains(LocalDateTime now) {
      return startedOn(now).isPresent();
    }

    /** Ngày khung giờ đang chạy bắt đầu, là hôm qua nếu bán qua đêm. Trống: đang ngoài giờ. */
    Optional<LocalDate> startedOn(LocalDateTime now) {
      var start = LocalTime.parse(from);
      var end = LocalTime.parse(to);
      var time = now.toLocalTime();
      var today = now.toLocalDate();
      boolean overnight = end.isBefore(start);
      if (!time.isBefore(start) && (overnight || time.isBefore(end))) {
        return Optional.of(today).filter(this::sells);
      }
      return overnight && time.isBefore(end)
          ? Optional.of(today.minusDays(1)).filter(this::sells)
          : Optional.empty();
    }

    private boolean sells(LocalDate day) {
      return days.contains(day.getDayOfWeek().getValue());
    }

    /** "06:00–10:00", thêm các ngày nếu không bán cả tuần. */
    String label() {
      var range = from + "–" + to;
      if (days.size() == 7) {
        return range;
      }
      boolean inARow = days.size() > 2 && days.getLast() - days.getFirst() == days.size() - 1;
      return range
          + " "
          + (inARow
              ? dayName(days.getFirst()) + "–" + dayName(days.getLast())
              : days.stream().map(Hours::dayName).collect(Collectors.joining(", ")));
    }

    private static String dayName(int day) {
      return day == 7 ? "CN" : "T" + (day + 1);
    }
  }

  /** {@code ticketOnly}: chỉ gọi được ở bàn có vé buffet kèm nhóm này; trống là không. */
  record CategoryView(
      UUID id,
      @NotBlank @Size(max = 100) String name,
      @NotNull Integer position,
      @NotNull Boolean active,
      @Nullable @Valid Hours hours,
      @Nullable @Size(max = 30) String station,
      @Nullable Boolean ticketOnly,
      @Nullable Integer version)
      implements Editable.View<CategoryView> {
    @Override
    public CategoryView normalized(UUID id, @Nullable Integer version) {
      return new CategoryView(
          id,
          name.strip(),
          position,
          active,
          hours == null ? null : hours.normalized(),
          station == null || station.isBlank() ? null : station.strip(),
          Boolean.TRUE.equals(ticketOnly),
          version);
    }
  }

  /** {@code notSoldOn}: các kênh không bán tùy chọn này, ở mọi cửa hàng (docs/specs/CHN-0). */
  record OptionView(
      @NotNull UUID id,
      @NotBlank @Size(max = 100) String name,
      @NotNull @Min(0) @Max(MAX_PRICE) Long price,
      @Size(max = 20) List<@NotNull SalesChannel> notSoldOn) {
    OptionView {
      notSoldOn = notSoldOn == null ? List.of() : notSoldOn;
    }

    OptionView normalized() {
      return new OptionView(
          id, name.strip(), price, notSoldOn.stream().distinct().sorted().toList());
    }
  }

  record OptionGroupView(
      UUID id,
      @NotBlank @Size(max = 100) String name,
      @NotNull @PositiveOrZero Integer minSelect,
      @NotNull @Min(1) Integer maxSelect,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid OptionView> options,
      @Nullable Integer version)
      implements Editable.View<OptionGroupView> {
    @AssertTrue(
        message = "số chọn ít nhất phải ≤ nhiều nhất ≤ số tùy chọn, và tùy chọn không trùng")
    boolean isSelectable() {
      if (minSelect == null || maxSelect == null || options == null || options.contains(null)) {
        return true; // đã có lỗi ở từng trường
      }
      return minSelect <= maxSelect
          && maxSelect <= options.size()
          && options.stream().map(OptionView::id).distinct().count() == options.size();
    }

    @Override
    public OptionGroupView normalized(UUID id, @Nullable Integer version) {
      return new OptionGroupView(
          id,
          name.strip(),
          minSelect,
          maxSelect,
          options.stream().map(OptionView::normalized).toList(),
          version);
    }
  }

  /** Một thùng bằng {@code size} đơn vị của hàng {@code itemId}. */
  record Pack(@NotNull UUID itemId, @NotNull @Min(2) @Max(10_000) Integer size) {}

  /** Mua từ {@code from} đơn vị thì mọi đơn vị theo giá này (docs/specs/CAT-10). */
  record QuantityPrice(
      @NotNull @Min(2) @Max(99_999) Integer from, @NotNull @Min(0) @Max(MAX_PRICE) Long price) {}

  /**
   * Phần riêng của hàng hóa, thứ bán nguyên món và không qua bếp. {@code service}: dịch vụ, không
   * có tồn (docs/specs/CAT-9). {@code tiers} theo số lượng tăng dần. {@code warrantyMonths} trống
   * là không ghi serial, 0 là ghi nhưng không bảo hành (docs/specs/INV-11).
   */
  record Goods(
      @NotBlank @Size(max = 20) String unit,
      @NotNull @Size(max = MAX_BARCODES)
          List<@NotNull @Pattern(regexp = BARCODE, message = NOT_A_BARCODE) String> barcodes,
      @Nullable @Valid Pack pack,
      @Nullable Boolean service,
      @Nullable @Size(max = MAX_TIERS) List<@NotNull @Valid QuantityPrice> tiers,
      @Nullable @Min(0) @Max(MAX_WARRANTY) Integer warrantyMonths) {
    boolean serves() {
      return Boolean.TRUE.equals(service);
    }

    boolean fits(Measure measure) {
      return unit != null
          && measure.unit().equals(unit.strip())
          && pack == null
          && warrantyMonths == null
          && (tiers == null || tiers.isEmpty());
    }

    @AssertTrue(message = "dịch vụ không có thùng")
    boolean isServicePlain() {
      return !serves() || pack == null;
    }

    @AssertTrue(message = "chỉ hàng bán lẻ từng cái mới ghi serial")
    boolean isWarrantyFitting() {
      return warrantyMonths == null || (!serves() && pack == null);
    }

    @AssertTrue(message = TIERS_MIXED_UP)
    boolean isTiersFalling() {
      return falling(tiers);
    }

    @AssertTrue(message = "mã vạch bị trùng")
    boolean isBarcodesDistinct() {
      return barcodes == null || distinct(barcodes);
    }

    Goods normalized() {
      return new Goods(
          unit.strip(), List.copyOf(barcodes), pack, serves(), copy(tiers), warrantyMonths);
    }
  }

  /** {@code quantity} phần của món {@code itemId} trong một combo. */
  record Part(@NotNull UUID itemId, @NotNull @Min(1) @Max(20) Integer quantity) {}

  /**
   * {@code productId}: biến thể của sản phẩm nào; chỉ để đọc. {@code goods} trống là món nấu.
   * {@code parts} có thì đây là combo. {@code measure} có thì {@code price} là giá một kg, mét,
   * lít.
   */
  record ItemView(
      UUID id,
      @NotNull UUID categoryId,
      @NotBlank @Size(max = 200) String name,
      @Size(max = 500) @Nullable String description,
      @NotNull @Min(0) @Max(MAX_PRICE) Long price,
      @NotNull Integer position,
      @NotNull Boolean active,
      @NotNull @Size(max = 20) List<@NotNull UUID> optionGroupIds,
      @Nullable UUID photoId,
      @Nullable @Valid Goods goods,
      @Nullable UUID productId,
      @Nullable @Size(max = 10) List<@NotNull @Valid Part> parts,
      @Nullable Measure measure,
      @Nullable Integer version)
      implements Editable.View<ItemView> {
    boolean combo() {
      return parts != null && !parts.isEmpty();
    }

    @AssertTrue(message = "combo cần ít nhất 2 phần, không trùng món và không phải hàng hóa")
    boolean isPartsFitting() {
      if (parts == null || parts.isEmpty() || parts.contains(null)) {
        return true;
      }
      if (parts.stream().anyMatch(p -> p.itemId() == null || p.quantity() == null)) {
        return true; // đã có lỗi ở từng trường
      }
      return goods == null
          && parts.stream().mapToInt(Part::quantity).sum() >= 2
          && distinct(parts.stream().map(Part::itemId).toList());
    }

    @AssertTrue(message = "món cân không có combo, thùng, giá sỉ, serial; đơn vị theo cách bán")
    boolean isMeasureFitting() {
      return measure == null || (!combo() && (goods == null || goods.fits(measure)));
    }

    @AssertTrue(message = "giá sỉ phải thấp hơn giá bán")
    boolean isTiersBelowPrice() {
      return goods == null || below(goods.tiers(), price);
    }

    @AssertTrue(message = "hàng hóa không có tùy chọn")
    boolean isGoodsPlain() {
      return goods == null || optionGroupIds == null || optionGroupIds.isEmpty();
    }

    @AssertTrue(message = "nhóm tùy chọn bị trùng")
    boolean isOptionGroupsDistinct() {
      return optionGroupIds == null
          || new HashSet<>(optionGroupIds).size() == optionGroupIds.size();
    }

    @Override
    public ItemView normalized(UUID id, @Nullable Integer version) {
      return new ItemView(
          id,
          categoryId,
          name.strip(),
          clean(description),
          price,
          position,
          active,
          optionGroupIds,
          photoId,
          goods == null ? null : goods.normalized(),
          null,
          parts == null ? List.of() : List.copyOf(parts),
          measure,
          version);
    }
  }

  /** {@code values} theo đúng thứ tự thuộc tính của sản phẩm. */
  record VariantView(
      @NotNull UUID id,
      @NotNull List<@NotBlank @Size(max = 30) String> values,
      @NotNull @Min(0) @Max(MAX_PRICE) Long price,
      @NotNull @Size(max = MAX_BARCODES)
          List<@NotNull @Pattern(regexp = BARCODE, message = NOT_A_BARCODE) String> barcodes,
      @NotNull Boolean active) {
    VariantView normalized() {
      return new VariantView(
          id, values.stream().map(String::strip).toList(), price, List.copyOf(barcodes), active);
    }
  }

  /**
   * Sản phẩm và mọi biến thể của nó, lưu một lần. {@code axes}: tên thuộc tính, như Màu, Cỡ. {@code
   * tiers} và {@code warrantyMonths} chung cho mọi biến thể.
   */
  record ProductView(
      UUID id,
      @NotNull UUID categoryId,
      @NotBlank @Size(max = 100) String name,
      @Size(max = 500) @Nullable String description,
      @Nullable UUID photoId,
      @NotNull Integer position,
      @NotNull Boolean active,
      @NotBlank @Size(max = 20) String unit,
      @NotNull @Size(min = 1, max = 3) List<@NotBlank @Size(max = 30) String> axes,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid VariantView> variants,
      @Nullable @Size(max = MAX_TIERS) List<@NotNull @Valid QuantityPrice> tiers,
      @Nullable @Min(0) @Max(MAX_WARRANTY) Integer warrantyMonths,
      @Nullable Integer version)
      implements Editable.View<ProductView> {
    @AssertTrue(message = TIERS_MIXED_UP)
    boolean isTiersFalling() {
      return falling(tiers);
    }

    @AssertTrue(message = "giá sỉ phải thấp hơn giá bán")
    boolean isTiersBelowPrice() {
      return variants == null
          || variants.contains(null)
          || below(
              tiers,
              variants.stream()
                  .map(VariantView::price)
                  .filter(Objects::nonNull)
                  .max(Long::compare)
                  .orElse(null));
    }

    @AssertTrue(message = "mỗi biến thể cần đủ giá trị, không trùng nhau và không trùng mã vạch")
    boolean isVariantsDistinct() {
      if (axes == null || variants == null || variants.contains(null)) {
        return true; // đã có lỗi ở từng trường
      }
      if (variants.stream()
          .anyMatch(v -> v.values() == null || v.values().contains(null) || v.barcodes() == null)) {
        return true;
      }
      return variants.stream().allMatch(v -> v.values().size() == axes.size())
          && distinct(variants.stream().map(VariantView::id).toList())
          && distinct(
              variants.stream()
                  .map(v ->
                      v.values().stream().map(x -> x.strip().toLowerCase(Locale.ROOT)).toList())
                  .toList())
          && distinct(variants.stream().flatMap(v -> v.barcodes().stream()).toList());
    }

    @Override
    public ProductView normalized(UUID id, @Nullable Integer version) {
      return new ProductView(
          id,
          categoryId,
          name.strip(),
          clean(description),
          photoId,
          position,
          active,
          unit.strip(),
          axes.stream().map(String::strip).toList(),
          variants.stream().map(VariantView::normalized).toList(),
          copy(tiers),
          warrantyMonths,
          version);
    }
  }

  /** Mua nhiều hơn mà không rẻ hơn thì chắc là gõ nhầm. */
  private static boolean falling(@Nullable List<QuantityPrice> tiers) {
    if (tiers == null || incomplete(tiers)) {
      return true; // đã có lỗi ở từng trường
    }
    return IntStream.range(1, tiers.size())
        .allMatch(i ->
            tiers.get(i).from() > tiers.get(i - 1).from()
                && tiers.get(i).price() < tiers.get(i - 1).price());
  }

  private static boolean below(@Nullable List<QuantityPrice> tiers, @Nullable Long price) {
    return tiers == null
        || price == null
        || incomplete(tiers)
        || tiers.stream().allMatch(t -> t.price() < price);
  }

  private static boolean incomplete(List<QuantityPrice> tiers) {
    return tiers.stream().anyMatch(t -> t == null || t.from() == null || t.price() == null);
  }

  private static List<QuantityPrice> copy(@Nullable List<QuantityPrice> tiers) {
    return tiers == null ? List.of() : List.copyOf(tiers);
  }

  private static boolean distinct(List<?> values) {
    return new HashSet<>(values).size() == values.size();
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
