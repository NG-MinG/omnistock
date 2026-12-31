package vn.omnistock.printing.internal;

import static vn.omnistock.printing.internal.LayoutBlock.Type.ADDRESS;
import static vn.omnistock.printing.internal.LayoutBlock.Type.CASHIER;
import static vn.omnistock.printing.internal.LayoutBlock.Type.CUSTOMER;
import static vn.omnistock.printing.internal.LayoutBlock.Type.FOOTER;
import static vn.omnistock.printing.internal.LayoutBlock.Type.GOODS;
import static vn.omnistock.printing.internal.LayoutBlock.Type.INVOICE_QR;
import static vn.omnistock.printing.internal.LayoutBlock.Type.LOGO;
import static vn.omnistock.printing.internal.LayoutBlock.Type.PAID;
import static vn.omnistock.printing.internal.LayoutBlock.Type.PHONE;
import static vn.omnistock.printing.internal.LayoutBlock.Type.PRINTED_AT;
import static vn.omnistock.printing.internal.LayoutBlock.Type.RECIPIENT;
import static vn.omnistock.printing.internal.LayoutBlock.Type.SHOP;
import static vn.omnistock.printing.internal.LayoutBlock.Type.SIGNS;
import static vn.omnistock.printing.internal.LayoutBlock.Type.SUMS;
import static vn.omnistock.printing.internal.LayoutBlock.Type.TEXT;
import static vn.omnistock.printing.internal.LayoutBlock.Type.TITLE;
import static vn.omnistock.printing.internal.LayoutBlock.Type.VALID_UNTIL;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.MatchResult;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.error.BusinessException;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.internal.LayoutBlock.Type;

/** Bố cục nào được phép in. Quy tắc: docs/specs/PRN-3. */
final class PrintLayout {
  static final int MOST_BLOCKS = 40;
  private static final int MOST_TEXTS = 12;
  private static final int LONGEST_TEXT = 200;

  /** Khách đọc từ trên xuống: món, rồi cộng tiền, rồi đã trả. */
  private static final List<Type> MONEY = List.of(GOODS, SUMS, PAID);

  private static final Pattern VARIABLE = Pattern.compile("\\{\\{([^{}]*)}}");
  private static final Pattern CONTROL = Pattern.compile("[\\p{Cc}\\u2028\\u2029]");

  /** Thứ hay viết xen giữa các chữ số, gồm cả ký tự không nhìn thấy. */
  private static final Pattern BETWEEN_DIGITS = Pattern.compile("[\\s\\p{Z}\\p{Cf}\\p{Pd}._,*|]+");

  private static final Pattern LONG_NUMBER = Pattern.compile("\\p{Nd}{8,}");
  private static final Pattern MARKS = Pattern.compile("\\p{M}+");
  private static final Pattern BETWEEN_WORDS = Pattern.compile("[^\\p{L}\\p{N}]+");
  private static final Pattern TAX_INVOICE =
      Pattern.compile("hoa ?don ?(dien ?tu ?)?(gia ?tri ?gia ?tang|gtgt|vat)");

  private PrintLayout() {}

  /** Phiếu nội bộ không có bố cục riêng. */
  static boolean has(PrintKind kind) {
    return !standard(kind).isEmpty();
  }

  /** Đủ khối, đúng thứ tự PRN-1 đang in. */
  static List<Type> standard(PrintKind kind) {
    return switch (kind) {
      case BILL, RECEIPT ->
          List.of(
              LOGO,
              SHOP,
              ADDRESS,
              PHONE,
              TITLE,
              GOODS,
              SUMS,
              PAID,
              CUSTOMER,
              INVOICE_QR,
              PRINTED_AT,
              CASHIER,
              FOOTER);
      case DELIVERY ->
          List.of(
              LOGO,
              SHOP,
              ADDRESS,
              PHONE,
              TITLE,
              RECIPIENT,
              GOODS,
              SUMS,
              PAID,
              SIGNS,
              PRINTED_AT,
              CASHIER,
              FOOTER);
      case QUOTE ->
          List.of(
              LOGO,
              SHOP,
              ADDRESS,
              PHONE,
              TITLE,
              CUSTOMER,
              GOODS,
              SUMS,
              VALID_UNTIL,
              PRINTED_AT,
              CASHIER,
              FOOTER);
      case KITCHEN, RETURN, CASH_MOVE, SHIFT, STOCK -> List.of();
    };
  }

  static List<LayoutBlock> without(PrintKind kind, Collection<PrintPart> hidden) {
    var gone = hidden.stream().map(p -> Type.valueOf(p.name())).collect(Collectors.toSet());
    return standard(kind).stream().filter(t -> !gone.contains(t)).map(LayoutBlock::of).toList();
  }

  /** Khối không bỏ được. */
  static List<Type> required(PrintKind kind) {
    var removable = removable(kind);
    return standard(kind).stream().filter(t -> !removable.contains(t)).toList();
  }

  static List<PrintPart> hidden(PrintKind kind, List<LayoutBlock> layout) {
    var used = types(layout);
    return PrintPart.of(kind).stream()
        .filter(p -> !used.contains(Type.valueOf(p.name())))
        .sorted()
        .toList();
  }

  private static Set<Type> removable(PrintKind kind) {
    return PrintPart.of(kind).stream().map(p -> Type.valueOf(p.name())).collect(Collectors.toSet());
  }

  private static List<Type> types(List<LayoutBlock> layout) {
    return layout.stream().map(LayoutBlock::type).toList();
  }

  static List<LayoutBlock> checked(PrintKind kind, List<LayoutBlock> sent) {
    if (!has(kind)) {
      throw refused("Loại phiếu này chưa sửa được bố cục");
    }
    var layout = sent.stream().map(LayoutBlock::tidy).toList();
    if (layout.size() > MOST_BLOCKS) {
      throw refused("Mẫu có nhiều nhất " + MOST_BLOCKS + " khối");
    }
    checkBlocks(kind, types(layout));
    var texts = texts(layout);
    if (texts.size() > MOST_TEXTS) {
      throw refused("Mẫu có nhiều nhất " + MOST_TEXTS + " dòng chữ");
    }
    texts.forEach(text -> checkText(kind, text));
    return layout;
  }

  private static void checkBlocks(PrintKind kind, List<Type> types) {
    var allowed = standard(kind);
    var seen = new HashSet<Type>();
    for (var type : types) {
      if (!type.free() && !allowed.contains(type)) {
        throw refused("Phiếu này không có khối " + type);
      }
      if (!type.free() && !seen.add(type)) {
        throw refused("Khối " + type + " bị lặp");
      }
    }
    for (var type : required(kind)) {
      if (!seen.contains(type)) {
        throw refused("Thiếu khối bắt buộc " + type);
      }
    }
    var money = types.stream().filter(MONEY::contains).toList();
    if (!money.equals(MONEY.stream().filter(seen::contains).toList())) {
      throw refused("Món, cộng tiền, đã thu phải theo đúng thứ tự đó");
    }
  }

  private static void checkText(PrintKind kind, String text) {
    if (text.isEmpty()) {
      throw refused("Có dòng chữ đang trống");
    }
    if (text.length() > LONGEST_TEXT || CONTROL.matcher(text).find()) {
      throw refused("Mỗi dòng chữ dài nhất " + LONGEST_TEXT + " ký tự, không xuống dòng");
    }
    var known = PrintVariable.of(kind);
    for (var name : VARIABLE.matcher(text).results().map(r -> r.group(1)).toList()) {
      if (!known.contains(name)) {
        throw BusinessException.invalid(
            "VARIABLE_UNKNOWN", "Phiếu này không có biến {{" + name + "}}");
      }
    }
    var rest = VARIABLE.matcher(text).replaceAll(" ");
    if (rest.contains("{{") || rest.contains("}}")) {
      throw BusinessException.invalid("VARIABLE_UNKNOWN", "Có biến viết dở: thiếu {{ hoặc }}");
    }
    if (TAX_INVOICE.matcher(plain(VARIABLE.matcher(text).replaceAll(""))).find()) {
      throw BusinessException.invalid(
          "LOOKS_LIKE_INVOICE", "Phiếu này không phải hóa đơn thuế nên không ghi như vậy được");
    }
  }

  /**
   * Số dài mới xuất hiện, trừ điện thoại cửa hàng: có thể là số tài khoản lạ. Các dòng chữ liền
   * nhau được đọc nối vào nhau, để không tách một số ra hai dòng.
   */
  static boolean addsLongNumber(
      List<LayoutBlock> before, List<LayoutBlock> after, @Nullable String storePhone) {
    var known = new HashSet<>(longNumbers(before));
    if (storePhone != null) {
      known.addAll(longNumbers(storePhone));
    }
    return !known.containsAll(longNumbers(after));
  }

  private static List<String> longNumbers(List<LayoutBlock> layout) {
    var numbers = new ArrayList<String>();
    var together = new StringBuilder();
    for (var block : layout) {
      if (block.type() == TEXT && block.text() != null) {
        numbers.addAll(longNumbers(block.text()));
        together.append(block.text());
      } else {
        numbers.addAll(longNumbers(together.toString()));
        together.setLength(0);
      }
    }
    numbers.addAll(longNumbers(together.toString()));
    return numbers;
  }

  private static List<String> longNumbers(String text) {
    var same = Normalizer.normalize(text, Normalizer.Form.NFKC);
    return LONG_NUMBER
        .matcher(BETWEEN_DIGITS.matcher(same).replaceAll(""))
        .results()
        .map(MatchResult::group)
        .toList();
  }

  private static List<String> texts(List<LayoutBlock> layout) {
    return layout.stream()
        .filter(b -> b.type() == TEXT)
        .flatMap(b -> Stream.ofNullable(b.text()))
        .toList();
  }

  private static String plain(String text) {
    var bare = MARKS.matcher(Normalizer.normalize(text, Normalizer.Form.NFKD)).replaceAll("");
    return BETWEEN_WORDS.matcher(bare.toLowerCase(Locale.ROOT).replace('đ', 'd')).replaceAll(" ");
  }

  private static BusinessException refused(String why) {
    return BusinessException.invalid("LAYOUT_INVALID", why);
  }
}
