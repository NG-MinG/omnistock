package vn.omnistock.promotion.internal;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuDirectory;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.PaidItem;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.promotion.internal.LoyaltyRules.Rate;
import vn.omnistock.promotion.internal.LoyaltyRules.Tier;
import vn.omnistock.promotion.internal.PointFormula.Line;
import vn.omnistock.promotion.internal.PromotionViews.BoostState;
import vn.omnistock.promotion.internal.PromotionViews.BoostView;
import vn.omnistock.promotion.internal.PromotionViews.FormulaLine;
import vn.omnistock.promotion.internal.PromotionViews.FormulaResult;
import vn.omnistock.promotion.internal.PromotionViews.ProgramView;
import vn.omnistock.promotion.internal.PromotionViews.RateView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Đọc, đổi và thử công thức tích điểm (docs/specs/CRM-6). */
@Service
@RequiredArgsConstructor
class LoyaltyRulebook {
  private static final Role[] MANAGERS = {Role.OWNER, Role.MANAGER};

  private final LoyaltyProgramRepository programs;
  private final LoyaltyRateRepository rates;
  private final LoyaltyBoostRepository boosts;
  private final PointEntryRepository entries;
  private final MenuDirectory menu;
  private final StoreDirectory stores;
  private final Settings settings;
  private final AuditLog audit;

  LoyaltyRules rules() {
    return rules(current());
  }

  private @Nullable LoyaltyProgram current() {
    return programs.findAll().stream().findFirst().orElse(null);
  }

  /**
   * Bill đang đóng lúc chủ cửa hàng bấm lưu vẫn thấy trọn một bộ, vì mức và đợt đi theo revision.
   */
  private LoyaltyRules rules(@Nullable LoyaltyProgram program) {
    if (program == null) {
      return LoyaltyRules.OFF;
    }
    return new LoyaltyRules(
        program.enabled(),
        program.months(),
        program.tiers(),
        rates.findAllByRevision(program.revision()).stream()
            .map(LoyaltyRate::rate)
            .sorted(Comparator.comparing(Rate::key))
            .toList(),
        boosts.findRevision(program.revision()).stream().map(LoyaltyBoost::boost).toList(),
        program.limits());
  }

  /** Mức và hệ số nhân của từng mặt hàng nếu bill đóng vào lúc {@code at}. */
  List<Line> lines(
      LoyaltyRules rules, Tier tier, UUID storeId, FormulaClock at, List<PaidItem> items) {
    boolean byCategory = rules.rates().stream().anyMatch(r -> r.categoryId() != null);
    var ids = items.stream().map(PaidItem::itemId).collect(Collectors.toSet());
    var categories = byCategory && !ids.isEmpty() ? menu.categoriesOf(ids) : Map.<UUID, UUID>of();
    return PointFormula.lines(rules, tier, categories, storeId, at, items);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public ProgramView program(CurrentUser user) {
    user.require(MANAGERS);
    return view(current());
  }

  @Transactional
  public ProgramView change(CurrentUser user, LoyaltyRules wanted, @Nullable Integer version) {
    user.require(Role.OWNER);
    var existing = current();
    var before = rules(existing);
    if (existing != null && before.equals(wanted)) {
      return view(existing);
    }
    if (!Objects.equals(existing == null ? null : existing.version(), version)) {
      throw BusinessException.conflict("EDIT_CONFLICT", "Người khác vừa đổi luật, hãy tải lại");
    }
    requireOurs(wanted);
    requireSane(wanted);
    var program = existing == null ? new LoyaltyProgram(user.tenantId()) : existing;
    program.change(wanted);
    programs.saveAndFlush(program); // khóa dòng luật trước, rồi mới thêm mức của revision này
    rates.saveAll(
        wanted.rates().stream().map(r -> new LoyaltyRate(program.revision(), r)).toList());
    boosts.saveAll(
        IntStream.range(0, wanted.boosts().size())
            .mapToObj(i -> new LoyaltyBoost(program.revision(), i, wanted.boosts().get(i)))
            .toList());
    boosts.flush();
    var names = names(before, wanted);
    audit.record(
        user.userId(),
        "LOYALTY_PROGRAM_CHANGED",
        Map.of("from", written(before, names), "to", written(wanted, names)));
    return view(program);
  }

  /** Không ghi gì. {@code items}: tiền thực trả giả định của từng mặt hàng. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public FormulaResult tryOut(
      CurrentUser user,
      LoyaltyRules rules,
      Tier tier,
      UUID storeId,
      FormulaClock at,
      Map<UUID, Long> items) {
    user.require(MANAGERS);
    stores.requireAccess(user, storeId);
    requireOurs(rules);
    requireSane(rules);
    var names = menu.names(items.keySet(), Set.of());
    if (names.size() != items.size()) {
      throw BusinessException.notFound();
    }
    var sold =
        items.entrySet().stream()
            .map(i -> new PaidItem(i.getKey(), names.getOrDefault(i.getKey(), ""), i.getValue()))
            .toList();
    var lines = lines(rules, tier, storeId, at, sold);
    return view(
        lines,
        PointFormula.result(lines, rules.limits().minBill(), rules.limits().maxPoints()),
        rules.limits().minBill());
  }

  static FormulaResult view(List<Line> lines, PointFormula.Result result, long minBill) {
    return new FormulaResult(
        lines.stream()
            .map(l ->
                new FormulaLine(
                    l.itemId(),
                    l.name(),
                    l.paid(),
                    l.permille(),
                    l.basis(),
                    l.tenths(),
                    l.boostName(),
                    l.points()))
            .toList(),
        result.spent(),
        minBill,
        result.belowMinimum(),
        result.capped(),
        result.points());
  }

  private void requireOurs(LoyaltyRules rules) {
    var ourStores = stores.names().keySet();
    if (!menu.hasItems(itemIds(rules))
        || !menu.hasCategories(categoryIds(rules))
        || !rules.boosts().stream().allMatch(b -> ourStores.containsAll(b.storeIds()))) {
      throw BusinessException.notFound();
    }
  }

  /** Mức sau khi nhân không quá 30%, và nói rõ mức nào vượt. Đợt đã hết hạn thì thôi. */
  private void requireSane(LoyaltyRules rules) {
    var today = FormulaClock.now().businessDay();
    var most =
        rules.boosts().stream()
            .filter(b -> !b.endsOn().isBefore(today))
            .max(Comparator.comparingInt(Boost::tenths))
            .orElse(null);
    int tenths = most == null ? 10 : most.tenths();
    var names = names(rules, rules);
    var all = new ArrayList<Map.Entry<String, Integer>>();
    rules.tiers().forEach(t -> all.add(Map.entry("Hạng " + t.name(), t.permille())));
    rules.rates().forEach(r -> all.add(Map.entry(name(r, names), r.permille())));
    for (var rate : all) {
      if (PointFormula.tooHigh(rate.getValue(), tenths)) {
        throw BusinessException.invalid(
            "EARN_TOO_HIGH",
            "%s tích %s%%%s, vượt mức cao nhất 30%%"
                .formatted(
                    rate.getKey(),
                    decimal(rate.getValue()),
                    most == null ? "" : " nhân " + decimal(tenths) + " của đợt " + most.name()));
      }
    }
  }

  private static String decimal(int tenths) {
    return tenths % 10 == 0 ? "" + tenths / 10 : tenths / 10 + "," + tenths % 10;
  }

  private static Set<UUID> itemIds(LoyaltyRules rules) {
    return ids(rules.rates().stream().map(Rate::itemId).toList());
  }

  private static Set<UUID> categoryIds(LoyaltyRules rules) {
    return ids(rules.rates().stream().map(Rate::categoryId).toList());
  }

  private static Set<UUID> ids(List<@Nullable UUID> some) {
    var found = new HashSet<UUID>();
    for (var id : some) {
      if (id != null) {
        found.add(id);
      }
    }
    return found;
  }

  private Map<UUID, String> names(LoyaltyRules a, LoyaltyRules b) {
    var items = itemIds(a);
    items.addAll(itemIds(b));
    var categories = categoryIds(a);
    categories.addAll(categoryIds(b));
    return menu.names(items, categories);
  }

  private static String name(Rate rate, Map<UUID, String> names) {
    var id = rate.itemId() != null ? rate.itemId() : rate.categoryId();
    return id == null ? "" : names.getOrDefault(id, "");
  }

  /** Nội dung nhật ký: kèm tên mặt hàng, vì người đọc không hiểu mã. */
  private static Map<String, @Nullable Object> written(
      LoyaltyRules rules, Map<UUID, String> names) {
    var all = new LinkedHashMap<String, @Nullable Object>();
    all.put("enabled", rules.enabled());
    all.put("months", rules.months());
    all.put("tiers", rules.tiers());
    all.put(
        "rates",
        rules.rates().stream()
            .map(r -> {
              var one = new HashMap<String, @Nullable Object>();
              one.put(r.itemId() != null ? "itemId" : "categoryId", key(r));
              one.put("name", name(r, names));
              one.put("permille", r.permille());
              return one;
            })
            .toList());
    all.put(
        "boosts",
        rules.boosts().stream()
            .map(b ->
                Map.of(
                    "name", b.name(),
                    "tenths", b.tenths(),
                    "startsOn", b.startsOn(),
                    "endsOn", b.endsOn(),
                    "hours", b.hours().label(),
                    "storeIds", b.storeIds()))
            .toList());
    all.put("minBill", rules.limits().minBill());
    all.put("maxPoints", rules.limits().maxPoints());
    all.put("minUse", rules.limits().minUse());
    all.put("maxUsePercent", rules.limits().maxUsePercent());
    return all;
  }

  private static @Nullable UUID key(Rate rate) {
    return rate.itemId() != null ? rate.itemId() : rate.categoryId();
  }

  private ProgramView view(@Nullable LoyaltyProgram program) {
    var rules = rules(program);
    var now = FormulaClock.now();
    var names = names(rules, rules);
    var held = entries.outstanding(now.businessDay());
    return new ProgramView(
        rules.enabled(),
        rules.months(),
        settings.ofShop().count(Setting.TIER_WINDOW),
        rules.tiers(),
        rules.rates().stream()
            .map(r -> new RateView(r.itemId(), r.categoryId(), name(r, names), r.permille()))
            .sorted(Comparator.comparing(RateView::name))
            .toList(),
        rules.boosts().stream().map(b -> new BoostView(b, state(b, now))).toList(),
        rules.limits(),
        held.getPoints(),
        held.getMembers(),
        program == null ? null : program.version());
  }

  private static BoostState state(Boost boost, FormulaClock now) {
    LocalDate day = boost.hours().dayOf(now.clock(), now.businessDay());
    if (day.isAfter(boost.endsOn())) {
      return BoostState.ENDED;
    }
    if (day.isBefore(boost.startsOn())) {
      return BoostState.UPCOMING;
    }
    return boost.hours().contains(now.clock(), now.businessDay())
        ? BoostState.RUNNING
        : BoostState.WAITING;
  }
}
