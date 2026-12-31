package vn.omnistock.catalog.internal;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.GoodsSaved;
import vn.omnistock.catalog.internal.MenuService.Saved;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.SetupProgress;

/** Sản phẩm có biến thể. Quy tắc: docs/specs/CAT-1. */
@Service
@RequiredArgsConstructor
class ProductService {
  static final Comparator<Item> IN_ORDER =
      Comparator.comparing(Item::variantPosition, Comparator.nullsLast(Comparator.naturalOrder()));

  private final ProductRepository products;
  private final ItemRepository items;
  private final PriceChangeRepository priceChanges;
  private final GoodsRules rules;
  private final ChannelService channels;
  private final SetupProgress progress;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;

  @Transactional
  public Saved<Menu.ProductView> save(CurrentUser user, UUID id, Menu.ProductView request) {
    rules.requireSharedMenuEditor(user);
    rules.takeTurn();
    rules.requireOutsideTickets(request.categoryId());
    var wanted = request.normalized(id, null);
    var existing = products.findById(id);
    var variantById =
        items.findAllByProductId(id).stream()
            .collect(Collectors.toMap(Item::id, Function.identity()));
    Menu.@Nullable ProductView before =
        existing.map(p -> view(p, List.copyOf(variantById.values()))).orElse(null);
    if (before != null) {
      if (before.equals(request.normalized(id, before.version()))) {
        return new Saved<>(before, before);
      }
      requireEditable(before, request);
    }
    var ids = wanted.variants().stream().map(Menu.VariantView::id).toList();
    if (items.findAllById(ids).stream().anyMatch(i -> !variantById.containsKey(i.id()))) {
      throw BusinessException.conflict("VARIANT_REUSED", "Mã biến thể này đã dùng cho món khác");
    }
    rules.requireFreeBarcodes(
        wanted.variants().stream().flatMap(v -> v.barcodes().stream()).toList(), ids);

    var product = existing.orElseGet(() -> new Product(id));
    product.apply(wanted);
    products.saveAndFlush(product);
    var oldPrices = variantById.values().stream().collect(Collectors.toMap(Item::id, Item::price));
    var saved =
        IntStream.range(0, wanted.variants().size())
            .mapToObj(i -> {
              var variant = wanted.variants().get(i);
              var item = variantById.getOrDefault(variant.id(), new Item(variant.id()));
              item.apply(wanted, variant, i);
              return item;
            })
            .toList();
    items.saveAllAndFlush(saved);
    channels.followSiblings(
        oldPrices.keySet(),
        saved.stream().map(Item::id).filter(i -> !oldPrices.containsKey(i)).toList());
    var repriced =
        saved.stream()
            .filter(i -> !Objects.equals(oldPrices.get(i.id()), i.price()))
            .map(i -> new PriceChange(i.id(), null, i.price(), user.userId()))
            .toList();
    var oldTiers = before == null ? List.of() : before.tiers();
    if (!repriced.isEmpty() || !Objects.equals(oldTiers, wanted.tiers())) {
      rules.requirePriceSetter(user);
      priceChanges.saveAll(repriced);
    }
    publisher.publishEvent(new GoodsSaved(saved.stream().map(Item::forStock).toList()));

    progress.reached(SetupProgress.Step.MENU_ADDED);
    var after = view(product, saved);
    audit.record(
        user.userId(),
        before == null ? "PRODUCT_CREATED" : "PRODUCT_CHANGED",
        before == null
            ? Map.of("id", id, "to", after)
            : Map.of("id", id, "from", before, "to", after));
    return new Saved<>(before, after);
  }

  private static void requireEditable(Menu.ProductView before, Menu.ProductView request) {
    if (!Objects.equals(before.version(), request.version())) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa sửa mục này, hãy tải lại");
    }
    if (!before.unit().equals(request.unit().strip())) {
      throw GoodsRules.unitLocked();
    }
    var kept = request.variants().stream().map(Menu.VariantView::id).collect(Collectors.toSet());
    if (!before.variants().stream().allMatch(v -> kept.contains(v.id()))) {
      throw BusinessException.conflict(
          "VARIANT_MISSING", "Không xóa được biến thể đã tạo, hãy tắt bán");
    }
  }

  static Menu.ProductView view(Product product, List<Item> variants) {
    var any = variants.stream().findFirst();
    return product.view(
        variants.stream().sorted(IN_ORDER).map(Item::variantView).toList(),
        any.map(Item::tierViews).orElse(List.of()),
        any.map(Item::warrantyMonths).orElse(null));
  }
}
