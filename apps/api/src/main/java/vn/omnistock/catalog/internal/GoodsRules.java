package vn.omnistock.catalog.internal;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Quy tắc chung cho món, hàng hóa và sản phẩm. */
@Component
@RequiredArgsConstructor
@Transactional(propagation = Propagation.SUPPORTS)
class GoodsRules {
  private final ItemRepository items;
  private final OptionGroupRepository groups;
  private final BuffetPlanRepository plans;
  private final BuffetTicketRepository tickets;
  private final StoreDirectory stores;
  private final Settings settings;

  /** Thực đơn và giá chung ảnh hưởng mọi cửa hàng nên quản lý một chi nhánh không được sửa. */
  public void requireSharedMenuEditor(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.MENU);
    if (!stores.canAccessAll(user)) {
      throw new AccessDeniedException("Cần phụ trách mọi cửa hàng");
    }
  }

  /** Sửa phần riêng của một cửa hàng; nơi gọi tự kiểm cửa hàng. */
  public void requireStoreMenuEditor(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STORE_PRICE);
  }

  /** Gọi ở mọi chỗ giá bán sắp đổi, kể cả món mới (docs/specs/TEN-9, quy tắc 11). */
  public void requirePriceSetter(CurrentUser user) {
    if (user.role() != Role.OWNER && !settings.ofShop().on(Setting.MANAGER_PRICES)) {
      throw BusinessException.conflict("PRICE_BY_OWNER", "Quán này chỉ chủ quán đặt giá bán");
    }
  }

  /**
   * Mỗi quán lưu từng hàng hóa một. Mã vạch kiểm lúc commit, khi đã giữ khóa nhật ký; hai lần lưu
   * chồng nhau sẽ khóa chéo nếu không xếp hàng ngay từ đầu.
   */
  public void takeTurn() {
    items.lockGoods();
  }

  /** Database vẫn là nơi chặn cuối; ở đây để nêu được tên hàng đang giữ mã. */
  public void requireFreeBarcodes(List<String> codes, Collection<UUID> owners) {
    if (codes.isEmpty()) {
      return;
    }
    items.findAllByBarcodes(codes).stream()
        .filter(i -> !owners.contains(i.id()))
        .findFirst()
        .ifPresent(i -> {
          throw BusinessException.conflict(
              "BARCODE_TAKEN",
              "Mã vạch đã gắn cho %s%s".formatted(i.name(), i.active() ? "" : " (ngừng bán)"));
        });
  }

  /** Hàng gốc phải là hàng lẻ có thật, để một thùng luôn quy ra được số đơn vị. */
  public void requirePackable(UUID itemId, Menu.Pack pack) {
    boolean single =
        !pack.itemId().equals(itemId)
            && items.findById(pack.itemId()).map(Item::singleGoods).orElse(false);
    if (!single) {
      throw BusinessException.conflict("NOT_PACKABLE", "Hàng gốc của thùng phải là hàng bán lẻ");
    }
  }

  /**
   * Món nằm trong combo phải tự bán được mà không cần hỏi thêm. Không lồng combo, để số lượng món
   * bên trong luôn đọc được ngay.
   */
  public void requireComboParts(UUID comboId, List<Menu.Part> parts) {
    requireNotInCombo(comboId, "chứa món khác");
    var ids = parts.stream().map(Menu.Part::itemId).toList();
    var found = items.findAllById(ids);
    if (found.size() < ids.size() || ids.contains(comboId)) {
      throw notComboPart("Có món không dùng được trong combo");
    }
    if (tickets.existsByItemIdIn(ids)) {
      throw notComboPart("Vé buffet không cho vào combo được");
    }
    var asking =
        groups
            .findAllById(found.stream().flatMap(i -> i.optionGroupIds().stream()).toList())
            .stream()
            .filter(OptionGroup::required)
            .map(OptionGroup::id)
            .collect(Collectors.toSet());
    for (var part : found) {
      if (part.combo() || part.pack()) {
        throw notComboPart(part.name() + " là combo hoặc thùng, không cho vào combo được");
      }
      if (part.measure() != null) {
        throw notComboPart(part.name() + " bán theo cân, không cho vào combo được");
      }
      if (part.optionGroupIds().stream().anyMatch(asking::contains)) {
        throw notComboPart(
            part.name()
                + " bắt buộc chọn tùy chọn. Hãy gắn tùy chọn đó vào combo và dùng món khác");
      }
    }
  }

  /**
   * Vé chỉ nằm trong nhóm của loại vé, và nhóm đó chỉ chứa vé: nếu không, món thường sẽ thành vé
   * hoặc vé gọi được như món (docs/specs/DIN-9).
   */
  public void requireOutsideTickets(UUID itemId, UUID categoryId) {
    if (tickets.existsById(itemId)) {
      throw BusinessException.conflict("BUFFET_TICKET", "Vé buffet thì sửa ở loại vé của nó");
    }
    requireOutsideTickets(categoryId);
  }

  public void requireOutsideTickets(UUID categoryId) {
    if (plans.existsById(categoryId)) {
      throw BusinessException.conflict(
          "BUFFET_TICKET", "Nhóm này chỉ chứa vé buffet, hãy sửa ở Vé buffet");
    }
  }

  public void requireNotInCombo(UUID itemId, String change) {
    var combos = items.findCombosWith(itemId);
    if (!combos.isEmpty()) {
      throw BusinessException.conflict(
          "USED_IN_COMBO",
          "Món này nằm trong %s nên không %s được".formatted(combos.getFirst(), change));
    }
  }

  private static BusinessException notComboPart(String why) {
    return BusinessException.conflict("NOT_COMBO_PART", why);
  }

  static BusinessException unitLocked() {
    return BusinessException.conflict(
        "UNIT_LOCKED", "Không đổi được đơn vị. Hãy ngừng bán mục này và tạo mục mới");
  }
}
