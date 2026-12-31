package vn.omnistock.catalog.internal;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.internal.BuffetPlanView.TicketView;
import vn.omnistock.catalog.internal.MenuService.Saved;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;

/** Loại vé buffet. Quy tắc và quyền: docs/specs/DIN-9, mục "Cài đặt". */
@Service
@RequiredArgsConstructor
class BuffetPlanService {
  private static final int MAX_PLANS = 20;
  private static final String UNIT = "vé";

  private final BuffetPlanRepository plans;
  private final BuffetTicketRepository tickets;
  private final CategoryRepository categories;
  private final ItemRepository items;
  private final MenuService menu;
  private final GoodsRules rules;
  private final AuditLog audit;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<BuffetPlanView> all(CurrentUser user) {
    rules.requireSharedMenuEditor(user);
    var found = plans.findAll(Sort.by(Sort.Order.desc("active"), Sort.Order.asc("name")));
    var ofPlan = tickets.findAll().stream().collect(Collectors.groupingBy(BuffetTicket::planId));
    Map<UUID, Item> itemById =
        items
            .findAllById(
                ofPlan.values().stream().flatMap(List::stream).map(BuffetTicket::itemId).toList())
            .stream()
            .collect(Collectors.toMap(Item::id, Function.identity()));
    return found.stream()
        .map(p ->
            p.view(
                onSale(
                    ofPlan.getOrDefault(p.id(), List.of()).stream()
                        .map(t -> Objects.requireNonNull(itemById.get(t.itemId())))
                        .toList())))
        .toList();
  }

  /** Sửa vé, giá vé hay nhóm món đều là đổi giá bán. */
  @Transactional
  public Saved<BuffetPlanView> save(CurrentUser user, UUID id, BuffetPlanView request) {
    rules.requireSharedMenuEditor(user);
    rules.takeTurn();
    var existing = plans.findById(id);
    var own =
        items.findAllById(tickets.findAllByPlanId(id).stream().map(BuffetTicket::itemId).toList());
    @Nullable BuffetPlanView before = existing.map(p -> p.view(onSale(own))).orElse(null);
    var wanted = request.normalized(id, before == null ? null : before.version());
    if (before != null) {
      if (before.sameAs(wanted)) {
        return new Saved<>(before, before);
      }
      if (!Objects.equals(before.version(), request.version())) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa sửa loại vé này, hãy tải lại");
      }
    }
    rules.requirePriceSetter(user);
    requireDishes(wanted);
    if (wanted.active() && plans.countByActiveTrueAndIdNot(id) >= MAX_PLANS) {
      throw BusinessException.conflict(
          "TOO_MANY_PLANS", "Đang dùng quá nhiều loại vé, hãy ngừng bớt loại cũ");
    }
    var shelf = categories.findById(id).map(Category::view).orElse(null);
    if (before == null && shelf != null) {
      throw BusinessException.conflict("ID_REUSED", "Mã này đã dùng cho một nhóm món");
    }
    menu.storeCategory(
        user,
        id,
        new Menu.CategoryView(
            id,
            wanted.name(),
            shelf == null ? Math.toIntExact(categories.count()) : shelf.position(),
            wanted.active(),
            null,
            null,
            false,
            shelf == null ? null : shelf.version()));
    var plan = existing.orElseGet(() -> new BuffetPlan(id));
    plan.apply(wanted);
    plans.saveAndFlush(plan);
    var kept = saveTickets(user, id, own, wanted.tickets());
    var after = plan.view(kept);
    audit.record(
        user.userId(),
        before == null ? "BUFFET_PLAN_CREATED" : "BUFFET_PLAN_CHANGED",
        before == null
            ? Map.of("id", id, "to", after)
            : Map.of("id", id, "from", before, "to", after));
    return new Saved<>(before, after);
  }

  private void requireDishes(BuffetPlanView wanted) {
    var ids = wanted.categoryIds();
    if (categories.countByIdIn(ids) < ids.size()) {
      throw BusinessException.notFound();
    }
    if (ids.contains(wanted.id()) || plans.existsByIdIn(ids)) {
      throw BusinessException.invalid("TICKETS_NOT_DISHES", "Nhóm chứa vé không phải nhóm món");
    }
  }

  private List<Item> saveTickets(
      CurrentUser user, UUID planId, List<Item> own, List<TicketView> wanted) {
    var known = own.stream().map(Item::id).collect(Collectors.toSet());
    var fresh = wanted.stream().map(TicketView::itemId).filter(t -> !known.contains(t)).toList();
    if (!fresh.isEmpty() && items.countByIdIn(fresh) > 0) {
      throw BusinessException.conflict("TICKET_REUSED", "Mã vé này đã dùng cho món khác");
    }
    for (int i = 0; i < wanted.size(); i++) {
      var ticket = wanted.get(i);
      var now = own.stream().filter(o -> o.id().equals(ticket.itemId())).findFirst();
      menu.storeItem(
          user,
          ticket.itemId(),
          asItem(planId, ticket, i, now.map(Item::view).orElse(null), true, ticket.version()));
    }
    tickets.saveAllAndFlush(fresh.stream().map(t -> new BuffetTicket(t, planId)).toList());
    var staying = new HashSet<>(wanted.stream().map(TicketView::itemId).toList());
    for (var item : own) {
      if (item.active() && !staying.contains(item.id())) {
        var last = new TicketView(item.id(), item.name(), item.price(), item.version());
        menu.storeItem(
            user, item.id(), asItem(planId, last, 0, item.view(), false, item.version()));
      }
    }
    return onSale(items.findAllById(staying));
  }

  private static Menu.ItemView asItem(
      UUID planId,
      TicketView ticket,
      int position,
      Menu.@Nullable ItemView now,
      boolean active,
      @Nullable Integer version) {
    return new Menu.ItemView(
        ticket.itemId(),
        planId,
        ticket.name(),
        now == null ? null : now.description(),
        ticket.price(),
        position,
        active,
        List.of(),
        now == null ? null : now.photoId(),
        now == null ? new Menu.Goods(UNIT, List.of(), null, true, List.of(), null) : now.goods(),
        null,
        List.of(),
        null,
        now == null ? null : version);
  }

  private static List<Item> onSale(List<Item> all) {
    return all.stream()
        .filter(Item::active)
        .sorted(Comparator.comparingInt(Item::position).thenComparing(Item::id))
        .toList();
  }
}
