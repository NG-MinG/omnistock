package vn.omnistock.printing.internal;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Component;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.internal.LayoutBlock.Type;
import vn.omnistock.printing.internal.PrintTemplateService.Look;
import vn.omnistock.tenancy.ConfigKey;
import vn.omnistock.tenancy.ConfigLine;
import vn.omnistock.tenancy.ConfigPart;
import vn.omnistock.tenancy.ConfigParts;
import vn.omnistock.tenancy.CurrentUser;

/** Mỗi loại phiếu một phần. */
@Component
@RequiredArgsConstructor
class PrintingConfigParts implements ConfigParts {
  private final PrintTemplateService templates;

  @Override
  public List<ConfigPart<?>> all() {
    return Stream.of(PrintKind.values())
        .<ConfigPart<?>>map(kind -> new TemplatePart(kind, templates))
        .toList();
  }

  record TemplatePart(PrintKind kind, PrintTemplateService templates) implements ConfigPart<Look> {
    private static final String SHOWN = "SHOWN";

    @Override
    public ConfigKey key() {
      return PrintTemplateService.keyOf(kind);
    }

    @Override
    public Class<Look> type() {
      return Look.class;
    }

    @Override
    public Look read(@Nullable UUID storeId) {
      return Look.of(templates.current(Objects.requireNonNull(storeId), kind));
    }

    @Override
    public List<ConfigLine> lines(Look from, Look to) {
      var lines = new ArrayList<>(ConfigLine.of("PAPER", from.paper(), to.paper()).toList());
      for (var part : PrintPart.of(kind).stream().sorted().toList()) {
        ConfigLine.of("PART", part.name(), shown(from, part), shown(to, part)).forEach(lines::add);
      }
      var texts = ConfigLine.of("TEXT", texts(from), texts(to)).toList();
      lines.addAll(texts);
      if (!arranged(from, to, texts.isEmpty()).equals(arranged(to, from, texts.isEmpty()))) {
        lines.add(new ConfigLine("ARRANGEMENT", null, null, "CHANGED"));
      }
      return List.copyOf(lines);
    }

    private static @Nullable String shown(Look look, PrintPart part) {
      return look.hidden().contains(part) ? null : SHOWN;
    }

    private static @Nullable String texts(Look look) {
      var all =
          look.layout().stream()
              .filter(b -> b.type() == Type.TEXT)
              .map(LayoutBlock::text)
              .filter(Objects::nonNull)
              .collect(Collectors.joining("\n"));
      return all.isEmpty() ? null : all;
    }

    /** Thứ tự và kiểu chữ, không tính những dòng đã nói riêng là thêm, bớt hay đổi chữ. */
    private static List<LayoutBlock> arranged(Look look, Look other, boolean sameTexts) {
      Set<Type> told = EnumSet.noneOf(Type.class);
      Stream.concat(look.hidden().stream(), other.hidden().stream())
          .forEach(p -> told.add(Type.valueOf(p.name())));
      if (!sameTexts) {
        told.add(Type.TEXT);
      }
      return look.layout().stream().filter(b -> !told.contains(b.type())).toList();
    }

    @Override
    public void apply(CurrentUser user, @Nullable UUID storeId, Look wanted) {
      var store = Objects.requireNonNull(storeId);
      templates.change(
          user,
          store,
          kind,
          wanted.paper(),
          Set.copyOf(wanted.hidden()),
          PrintLayout.has(kind) ? wanted.layout() : null,
          templates.current(store, kind).version());
    }
  }
}
