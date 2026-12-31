package vn.omnistock.catalog.internal;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.catalog.PriceGroups;
import vn.omnistock.catalog.internal.MenuService.Saved;
import vn.omnistock.catalog.internal.PriceGroupView.GroupPrice;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;

/** Giá theo nhóm khách. Quy tắc: docs/specs/CAT-11. */
@Service
@RequiredArgsConstructor
class PriceGroupService implements PriceGroups {
  private static final int MAX_GROUPS = 5;

  private final PriceGroupRepository groups;
  private final ItemRepository items;
  private final GoodsRules rules;
  private final MenuEdits edits;

  @Transactional(readOnly = true)
  public List<PriceGroupView> all(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    return groups.findAll(Sort.by(Sort.Order.desc("active"), Sort.Order.asc("name"))).stream()
        .map(PriceGroup::view)
        .toList();
  }

  /** Để Quầy hiện giá của khách đang chọn trước khi lập đơn. */
  @Transactional(readOnly = true)
  public List<PriceGroupView> active(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER, Role.CASHIER);
    return groups.findAllByActiveTrueOrderByName().stream().map(PriceGroup::view).toList();
  }

  @Transactional
  public Saved<PriceGroupView> save(CurrentUser user, UUID id, PriceGroupView request) {
    rules.requireSharedMenuEditor(user);
    rules.takeTurn();
    if (request.active()) {
      requireRoom(id, request.name().strip());
    }
    var priced = request.prices().stream().map(GroupPrice::itemId).collect(Collectors.toSet());
    if (items.findAllById(priced).size() < priced.size()) {
      throw BusinessException.notFound();
    }
    var saved = edits.save(user, "PRICE_GROUP", groups, PriceGroup::new, id, request);
    if (!saved.value().equals(saved.before())) {
      rules.requirePriceSetter(user);
    }
    return saved;
  }

  private void requireRoom(UUID id, String name) {
    if (groups.existsByActiveTrueAndNameIgnoreCaseAndIdNot(name, id)) {
      throw BusinessException.conflict("NAME_TAKEN", "Đã có nhóm giá tên " + name);
    }
    if (groups.countByActiveTrueAndIdNot(id) >= MAX_GROUPS) {
      throw BusinessException.conflict(
          "TOO_MANY_GROUPS", "Nhiều nhất %d nhóm giá, hãy tắt bớt nhóm cũ".formatted(MAX_GROUPS));
    }
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void requireAssigner(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    rules.requirePriceSetter(user);
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void requireGroup(UUID groupId) {
    if (!groups.existsById(groupId)) {
      throw BusinessException.notFound();
    }
  }
}
