package vn.omnistock.tenancy.internal;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.ShopStarted;
import vn.omnistock.tenancy.internal.ShopTemplate.TemplateView;

/** Mẫu quán của đại lý. Quy tắc: docs/specs/PAR-4. */
@Service
@RequiredArgsConstructor
class ShopTemplates {
  static final int MAX = 50;

  private final ShopTemplateRepository templates;
  private final SettingService settings;
  private final ApplicationEventPublisher publisher;
  private final AuditLog audit;

  @Transactional(readOnly = true)
  public List<TemplateView> list(CurrentUser user) {
    user.require(Role.OWNER);
    return templates.findAllByOrderByNameAscIdAsc().stream().map(ShopTemplate::view).toList();
  }

  /** Đọc trong phạm vi của đại lý, trước khi sang phạm vi của quán mới. */
  @Transactional(readOnly = true)
  public TemplateView usable(CurrentUser user, UUID id) {
    user.require(Role.OWNER);
    return templates
        .findById(id)
        .filter(ShopTemplate::active)
        .map(ShopTemplate::view)
        .orElseThrow(() ->
            BusinessException.notFound("TEMPLATE_NOT_FOUND", "Mẫu này không còn, chọn mẫu khác"));
  }

  @Transactional
  public TemplateView save(CurrentUser user, UUID id, TemplateView request) {
    user.require(Role.OWNER);
    var existing = templates.findById(id);
    @Nullable TemplateView before = existing.map(ShopTemplate::view).orElse(null);
    var wanted = request.cleaned(id, before == null ? null : before.version());
    if (before != null && before.equals(wanted)) {
      return before;
    }
    if (before != null && !Objects.equals(before.version(), request.version())) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa sửa mẫu này, hãy tải lại");
    }
    if (before == null && templates.count() >= MAX) {
      throw BusinessException.conflict("TOO_MANY_TEMPLATES", "Mỗi đại lý tối đa " + MAX + " mẫu");
    }
    if (wanted.active()
        && templates.existsByActiveTrueAndNameIgnoreCaseAndIdNot(wanted.name(), id)) {
      throw BusinessException.conflict("TEMPLATE_NAME_TAKEN", "Đã có mẫu tên " + wanted.name());
    }
    wanted
        .content()
        .levels()
        .forEach(l ->
            SettingService.requireAllowed(new SettingService.Change(l.name(), l.value()), null));
    var template = existing.orElseGet(() -> new ShopTemplate(id));
    template.apply(wanted);
    var after = templates.saveAndFlush(template).view();
    audit.record(
        user.userId(),
        "SHOP_TEMPLATE_SAVED",
        Map.of("id", id, "name", after.name(), "active", after.active()));
    return after;
  }

  /** Chỉ gọi trong transaction tạo quán. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void fill(UUID actorId, UUID shopId, UUID storeId, TemplateView template) {
    var setter = new CurrentUser(actorId, shopId, Role.OWNER, Set.of(storeId));
    var content = template.content();
    settings.change(
        setter,
        null,
        content.levels().stream()
            .map(l -> new SettingService.Change(l.name(), l.value()))
            .toList());
    publisher.publishEvent(
        new ShopStarted(
            setter,
            storeId,
            template.line() == BusinessLine.SERVICES,
            content.groups().stream()
                .map(g ->
                    new ShopStarted.Group(
                        g.name(),
                        g.dishes().stream()
                            .map(d -> new ShopStarted.Dish(d.name(), d.price(), d.unit()))
                            .toList()))
                .toList(),
            content.areas().stream()
                .map(a -> new ShopStarted.Area(a.name(), a.called(), a.count()))
                .toList()));
  }
}
