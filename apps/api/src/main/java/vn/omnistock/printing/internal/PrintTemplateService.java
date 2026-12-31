package vn.omnistock.printing.internal;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.internal.PrintViews.PrintTemplateView;
import vn.omnistock.tenancy.ConfigHistory;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Mẫu in của từng cửa hàng. Quy tắc: docs/specs/PRN-1, PRN-3. */
@Service
@RequiredArgsConstructor
class PrintTemplateService {
  /** Phần đặt được của một mẫu, để giữ lịch sử và chép. */
  record Look(Paper paper, List<PrintPart> hidden, List<LayoutBlock> layout) {
    static Look of(PrintTemplateView view) {
      return new Look(view.paper(), view.hidden(), view.layout());
    }
  }

  private final PrintTemplateRepository templates;
  private final StoreDirectory stores;
  private final ConfigHistory history;
  private final AuditLog audit;

  /** Ai in được phiếu nào đó cũng cần mẫu, nên mọi người trong cửa hàng đọc được. */
  @Transactional(readOnly = true)
  public List<PrintTemplateView> list(CurrentUser user, UUID storeId) {
    stores.requireAccess(user, storeId);
    var saved =
        templates.findAllByStoreId(storeId).stream()
            .collect(Collectors.toMap(PrintTemplate::kind, Function.identity()));
    return Stream.of(PrintKind.values()).map(k -> view(k, saved.get(k))).toList();
  }

  @Transactional
  public PrintTemplateView change(
      CurrentUser user,
      UUID storeId,
      PrintKind kind,
      Paper paper,
      Set<PrintPart> hidden,
      @Nullable List<LayoutBlock> layout,
      int version) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.PRINT_SETUP);
    stores.requireAccess(user, storeId);
    if (!PrintPart.of(kind).containsAll(hidden)) {
      throw BusinessException.invalid("PART_REQUIRED", "Phiếu này không có dòng đó để tắt");
    }
    history.lock(keyOf(kind), storeId);
    var saved = templates.findByStoreIdAndKind(storeId, kind).orElse(null);
    var before = view(kind, saved);
    var next = nextLayout(kind, before, hidden, layout);
    var gone =
        PrintLayout.has(kind) ? PrintLayout.hidden(kind, next) : hidden.stream().sorted().toList();
    if (before.paper() == paper && before.hidden().equals(gone) && before.layout().equals(next)) {
      return before;
    }
    if (before.version() != version) {
      throw BusinessException.conflict(
          "EDIT_CONFLICT", "Người khác vừa sửa mẫu in này, hãy tải lại");
    }
    if (!user.is(Role.OWNER)
        && PrintLayout.addsLongNumber(
            before.layout(), next, stores.signForGuests(storeId).phone())) {
      throw BusinessException.ownerOnly(
          "LONG_NUMBER_OWNER_ONLY",
          "Dòng chữ có số dài, có thể là số tài khoản: chỉ chủ cửa hàng lưu được");
    }
    var template = saved == null ? new PrintTemplate(storeId, kind) : saved;
    template.change(paper, gone, next);
    var after = view(kind, templates.saveAndFlush(template));
    history.record(user, keyOf(kind), storeId, Look.of(before), Look.of(after));
    audit.record(
        user.userId(),
        "PRINT_TEMPLATE_CHANGED",
        Map.of(
            "storeId", storeId,
            "kind", kind,
            "paper", paper,
            "hidden", gone,
            "layoutBefore", before.layout(),
            "layout", next));
    return after;
  }

  /** Mẫu đang dùng, kể cả khi cửa hàng chưa sửa gì. */
  @Transactional(readOnly = true)
  public PrintTemplateView current(UUID storeId, PrintKind kind) {
    return view(kind, templates.findByStoreIdAndKind(storeId, kind).orElse(null));
  }

  static ConfigKey keyOf(PrintKind kind) {
    return ConfigKey.valueOf("PRINT_" + kind);
  }

  /** Trang web bản cũ không gửi bố cục: đã có bố cục riêng thì giữ, chưa có thì theo dòng tắt. */
  private static List<LayoutBlock> nextLayout(
      PrintKind kind,
      PrintTemplateView before,
      Set<PrintPart> hidden,
      @Nullable List<LayoutBlock> sent) {
    if (sent != null) {
      return PrintLayout.checked(kind, sent);
    }
    var own = !before.layout().equals(PrintLayout.without(kind, before.hidden()));
    return own ? before.layout() : PrintLayout.without(kind, hidden);
  }

  /** Bản đã lưu lần đầu có phiên bản 1, để 0 luôn nghĩa là chưa ai sửa. */
  private static PrintTemplateView view(PrintKind kind, @Nullable PrintTemplate saved) {
    if (saved == null) {
      return view(kind, Paper.usualFor(kind), List.of(), PrintLayout.without(kind, List.of()), 0);
    }
    var version = saved.version();
    return view(
        kind, saved.paper(), saved.hidden(), saved.layout(), version == null ? 1 : version + 1);
  }

  private static PrintTemplateView view(
      PrintKind kind, Paper paper, List<PrintPart> hidden, List<LayoutBlock> layout, int version) {
    return new PrintTemplateView(
        kind,
        paper,
        PrintPart.of(kind).stream().sorted().toList(),
        hidden,
        layout,
        PrintLayout.standard(kind),
        PrintLayout.required(kind),
        PrintVariable.of(kind),
        version);
  }
}
