package vn.omnistock.printing.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.ValueSource;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.internal.LayoutBlock.Type;

/** docs/specs/PRN-3. */
class PrintLayoutTest {
  @ParameterizedTest
  @EnumSource(names = {"BILL", "RECEIPT", "DELIVERY", "QUOTE"})
  void moneyAndIdentityCannotBeLeftOutOrRepeated(PrintKind kind) {
    var required = PrintLayout.required(kind);
    assertThat(required)
        .contains(Type.SHOP, Type.TITLE, Type.GOODS, Type.SUMS, Type.PRINTED_AT)
        .doesNotContain(Type.LOGO, Type.FOOTER);
    for (var type : required) {
      var without = new ArrayList<>(PrintLayout.standard(kind));
      without.remove(type);
      assertRefused(kind, blocks(without), "LAYOUT_INVALID");
      var twice = new ArrayList<>(PrintLayout.standard(kind));
      twice.add(type);
      assertRefused(kind, blocks(twice), "LAYOUT_INVALID");
    }
  }

  @Test
  void moneyKeepsItsOrderButEverythingElseMoves() {
    var moved = new ArrayList<>(PrintLayout.standard(PrintKind.BILL));
    moved.remove(Type.TITLE);
    moved.addFirst(Type.TITLE);
    assertThat(PrintLayout.checked(PrintKind.BILL, blocks(moved))).isEqualTo(blocks(moved));
    moved.remove(Type.SUMS);
    moved.addFirst(Type.SUMS);
    assertRefused(PrintKind.BILL, blocks(moved), "LAYOUT_INVALID");
  }

  @Test
  void aBlockOfAnotherSlipIsRefused() {
    assertRefused(
        PrintKind.BILL, with(PrintKind.BILL, LayoutBlock.of(Type.SIGNS)), "LAYOUT_INVALID");
    assertRefused(PrintKind.SHIFT, List.of(LayoutBlock.of(Type.SHOP)), "LAYOUT_INVALID");
  }

  @Test
  void linesAndBlocksAreLimited() {
    var bill = PrintKind.BILL;
    assertThat(PrintLayout.checked(bill, with(bill, texts(12)))).hasSize(25);
    assertRefused(bill, with(bill, texts(13)), "LAYOUT_INVALID");
    var spaces = Stream.generate(() -> LayoutBlock.of(Type.SPACE)).limit(28);
    assertRefused(bill, with(bill, spaces.toArray(LayoutBlock[]::new)), "LAYOUT_INVALID");
    assertThat(PrintLayout.checked(bill, with(bill, text("a".repeat(200))))).isNotEmpty();
    for (var bad : List.of("a".repeat(201), " ", "hai\ndòng")) {
      assertRefused(bill, with(bill, text(bad)), "LAYOUT_INVALID");
    }
  }

  @Test
  void onlyVariablesOfThatSlipAreAccepted() {
    for (var kind : List.of(PrintKind.BILL, PrintKind.DELIVERY, PrintKind.QUOTE)) {
      for (var name : PrintVariable.of(kind)) {
        assertThat(PrintLayout.checked(kind, with(kind, text("Có {{" + name + "}}")))).isNotEmpty();
      }
    }
    assertThat(PrintVariable.of(PrintKind.BILL)).noneMatch(n -> n.contains("customer.phone"));
    for (var bad :
        List.of(
            "{{quote.number}}", "{{order.secret}}", "{{}}", "{{order.number", "}} a", "{{{a}}")) {
      assertRefused(PrintKind.BILL, with(PrintKind.BILL, text(bad)), "VARIABLE_UNKNOWN");
    }
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "HÓA ĐƠN GIÁ TRỊ GIA TĂNG",
        "Hoá đơn GTGT",
        "hoa don vat",
        "Hóa-đơn  (GTGT)",
        "Hóa đơn {{order.number}} VAT",
        "Hóa đơn điện tử VAT"
      })
  void aSlipCannotCallItselfATaxInvoice(String text) {
    assertRefused(PrintKind.RECEIPT, with(PrintKind.RECEIPT, text(text)), "LOOKS_LIKE_INVOICE");
  }

  @Test
  void ordinarySentencesAboutInvoicesAreFine() {
    var layout = with(PrintKind.RECEIPT, text("Cần hóa đơn, báo thu ngân trong ngày"));
    assertThat(PrintLayout.checked(PrintKind.RECEIPT, layout)).isEqualTo(layout);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "STK 0123456789",
        "STK 0123 456 789",
        "01.23.45.67.89",
        "0123\u200b4567\u200b89",
        "０１２３４５６７８９",
        "1234-5678"
      })
  void aNewLongNumberIsNoticed(String text) {
    assertThat(PrintLayout.addsLongNumber(List.of(), List.of(text(text)), null)).isTrue();
  }

  @Test
  void aNumberSplitOverTwoLinesIsNoticed() {
    assertThat(
            PrintLayout.addsLongNumber(List.of(), List.of(text("STK 01234"), text("56789")), null))
        .isTrue();
  }

  @Test
  void hoursThePhoneAndWhatTheOwnerAlreadyWroteAreFine() {
    var owners = List.of(text("STK 0123456789 ACB"));
    assertThat(PrintLayout.addsLongNumber(owners, List.of(text("CK 0123456789")), null)).isFalse();
    var usual =
        List.of(
            text("Mở cửa 07:00 - 22:00, từ 29/12/2026"),
            LayoutBlock.of(Type.LINE),
            text("Zalo 0912 345 678"));
    assertThat(PrintLayout.addsLongNumber(List.of(), usual, "0912.345.678")).isFalse();
    assertThat(PrintLayout.addsLongNumber(List.of(), usual, null)).isTrue();
  }

  // ---

  private static void assertRefused(PrintKind kind, List<LayoutBlock> layout, String code) {
    assertThatThrownBy(() -> PrintLayout.checked(kind, layout))
        .as("%s %s", kind, layout)
        .hasFieldOrPropertyWithValue("code", code);
  }

  private static List<LayoutBlock> blocks(List<Type> types) {
    return types.stream().map(LayoutBlock::of).toList();
  }

  private static List<LayoutBlock> with(PrintKind kind, LayoutBlock... more) {
    return Stream.concat(blocks(PrintLayout.standard(kind)).stream(), Stream.of(more)).toList();
  }

  private static LayoutBlock text(String text) {
    return new LayoutBlock(Type.TEXT, text, LayoutBlock.Align.LEFT, LayoutBlock.Size.NORMAL, false);
  }

  private static LayoutBlock[] texts(int count) {
    return Stream.generate(() -> text("Cảm ơn")).limit(count).toArray(LayoutBlock[]::new);
  }
}
