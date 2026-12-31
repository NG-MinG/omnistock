package vn.omnistock.catalog.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.catalog.internal.MenuService.Saved;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class MenuController {
  private final MenuService service;
  private final ProductService products;
  private final ChannelService channels;
  private final PriceGroupService priceGroups;
  private final BuffetPlanService buffets;
  private final ChannelItemService channelItems;

  /** {@code price} null = bỏ giá riêng, quay về giá đứng sau nó. */
  record StorePriceRequest(@Min(0) @Max(Menu.MAX_PRICE) @Nullable Long price) {}

  record SoldOutRequest(@NotNull Boolean soldOut) {}

  record WithheldRequest(@NotNull Boolean withheld) {}

  record ChannelListingRequest(
      @NotEmpty @Size(max = 500) Set<@NotNull UUID> itemIds,
      @NotEmpty Set<@NotNull SalesChannel> channels,
      @NotNull Boolean listed) {}

  /** {@code code}, {@code label}: như máy chủ trả lúc xem trước (docs/specs/CHN-7). */
  record ChannelItemRequest(
      @NotNull @Size(max = 600) @Pattern(regexp = ListingKey.PATTERN) String code,
      @NotBlank @Size(max = 600) String label,
      @NotNull UUID itemId,
      @NotNull @Min(1) @Max(999) Integer quantity,
      @Nullable Integer version) {}

  record ChannelItemsRequest(
      @NotEmpty @Size(max = 500) List<@NotNull @Valid ChannelItemRequest> items) {
    @AssertTrue(message = "một mã chỉ ghép một lần")
    boolean isEachOnce() {
      return items == null
          || items.stream()
                  .filter(Objects::nonNull)
                  .map(ChannelItemRequest::code)
                  .distinct()
                  .count()
              == items.size();
    }
  }

  @GetMapping("/menu")
  Menu getMenu(CurrentUser user) {
    return service.menu(user);
  }

  @PutMapping("/menu/categories/{id}")
  ResponseEntity<Menu.CategoryView> putCategory(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody Menu.CategoryView body) {
    return response(service.saveCategory(user, id, body));
  }

  @PutMapping("/menu/option-groups/{id}")
  ResponseEntity<Menu.OptionGroupView> putOptionGroup(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody Menu.OptionGroupView body) {
    return response(service.saveOptionGroup(user, id, body));
  }

  @PutMapping("/menu/items/{id}")
  ResponseEntity<Menu.ItemView> putItem(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody Menu.ItemView body) {
    return response(service.saveItem(user, id, body));
  }

  @PutMapping("/menu/products/{id}")
  ResponseEntity<Menu.ProductView> putProduct(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody Menu.ProductView body) {
    return response(products.save(user, id, body));
  }

  @GetMapping("/menu/items/{id}/prices")
  List<PriceChange.Entry> listPriceChanges(CurrentUser user, @PathVariable UUID id) {
    return service.priceHistory(user, id);
  }

  @GetMapping("/stores/{storeId}/menu")
  StoreMenu getStoreMenu(CurrentUser user, @PathVariable UUID storeId) {
    return service.storeMenu(user, storeId);
  }

  @PutMapping("/stores/{storeId}/menu/items/{id}/price")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStorePrice(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody StorePriceRequest body) {
    service.setStorePrice(user, storeId, id, body.price());
  }

  @GetMapping("/menu/channel-prices")
  List<ChannelPrice.View> listChannelPrices(CurrentUser user) {
    return service.channelPrices(user);
  }

  @PutMapping("/menu/items/{id}/channel-prices/{channel}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putChannelPrice(
      CurrentUser user,
      @PathVariable UUID id,
      @PathVariable SalesChannel channel,
      @Valid @RequestBody StorePriceRequest body) {
    service.setChannelPrice(user, id, channel, body.price());
  }

  @GetMapping("/stores/{storeId}/menu/channel-prices")
  List<StoreChannelPrice.StoreChannelPriceView> listStoreChannelPrices(
      CurrentUser user, @PathVariable UUID storeId) {
    return service.storeChannelPrices(user, storeId);
  }

  @PutMapping("/stores/{storeId}/menu/items/{id}/channel-prices/{channel}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStoreChannelPrice(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable SalesChannel channel,
      @Valid @RequestBody StorePriceRequest body) {
    service.setStoreChannelPrice(user, storeId, id, channel, body.price());
  }

  @GetMapping("/menu/channel-listings")
  List<ChannelService.ChannelListingView> listChannelListings(CurrentUser user) {
    return channels.listings(user);
  }

  @PutMapping("/menu/channel-listings")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putChannelListings(CurrentUser user, @Valid @RequestBody ChannelListingRequest body) {
    channels.list(user, body.itemIds(), body.channels(), body.listed());
  }

  @PutMapping("/stores/{storeId}/menu/channel-listings")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putStoreChannelListings(
      CurrentUser user,
      @PathVariable UUID storeId,
      @Valid @RequestBody ChannelListingRequest body) {
    channels.listAt(user, storeId, body.itemIds(), body.channels(), body.listed());
  }

  @GetMapping("/menu/channel-items/{channel}")
  List<ChannelItemService.ChannelItemView> listChannelItems(
      CurrentUser user, @PathVariable SalesChannel channel) {
    return channelItems.all(user, channel);
  }

  @PutMapping("/menu/channel-items/{channel}")
  List<ChannelItemService.ChannelItemView> putChannelItems(
      CurrentUser user,
      @PathVariable SalesChannel channel,
      @Valid @RequestBody ChannelItemsRequest body) {
    return channelItems.save(
        user,
        channel,
        body.items().stream()
            .map(i ->
                new ChannelItemService.Wanted(
                    i.code(), i.label().strip(), i.itemId(), i.quantity(), i.version()))
            .toList());
  }

  @GetMapping("/menu/price-schedules")
  List<MenuService.ListedSchedule> listPriceSchedules(CurrentUser user) {
    return service.priceSchedules(user);
  }

  @PutMapping("/menu/price-schedules/{id}")
  ResponseEntity<PriceScheduleView> putPriceSchedule(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody PriceScheduleView body) {
    return response(service.savePriceSchedule(user, id, body));
  }

  @GetMapping("/buffet-plans")
  List<BuffetPlanView> listBuffetPlans(CurrentUser user) {
    return buffets.all(user);
  }

  @PutMapping("/buffet-plans/{id}")
  ResponseEntity<BuffetPlanView> putBuffetPlan(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody BuffetPlanView body) {
    return response(buffets.save(user, id, body));
  }

  @GetMapping("/menu/price-groups")
  List<PriceGroupView> listPriceGroups(CurrentUser user) {
    return priceGroups.all(user);
  }

  @PutMapping("/menu/price-groups/{id}")
  ResponseEntity<PriceGroupView> putPriceGroup(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody PriceGroupView body) {
    return response(priceGroups.save(user, id, body));
  }

  @GetMapping("/price-groups")
  List<PriceGroupView> listActivePriceGroups(CurrentUser user) {
    return priceGroups.active(user);
  }

  @PutMapping("/stores/{storeId}/menu/items/{id}/sold-out")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putItemSoldOut(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody SoldOutRequest body) {
    service.setItemSoldOut(user, storeId, id, body.soldOut());
  }

  @PutMapping("/stores/{storeId}/menu/options/{id}/sold-out")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putOptionSoldOut(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody SoldOutRequest body) {
    service.setOptionSoldOut(user, storeId, id, body.soldOut());
  }

  @PutMapping("/stores/{storeId}/menu/options/{id}/withheld")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putOptionWithheld(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody WithheldRequest body) {
    service.withholdOption(user, storeId, id, body.withheld());
  }

  private static <T> ResponseEntity<T> response(Saved<T> saved) {
    return ResponseEntity.status(saved.created() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(saved.value());
  }
}
