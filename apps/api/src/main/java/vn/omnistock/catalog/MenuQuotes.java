package vn.omnistock.catalog;

import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** Báo giá mặt hàng đang bán tại một cửa hàng, để nơi gọi chụp vào đơn. */
public interface MenuQuotes {
  /**
   * {@code quantity} chỉ để xét giá sỉ (docs/specs/CAT-10). {@code measured}: số cân, bắt buộc với
   * mặt hàng bán theo cân (docs/specs/CAT-12).
   */
  record Choice(UUID itemId, List<UUID> optionIds, int quantity, @Nullable Integer measured) {
    /** Khách tự gọi thì không áp giá sỉ. */
    public Choice(UUID itemId, List<UUID> optionIds) {
      this(itemId, optionIds, 1, null);
    }
  }

  /**
   * {@code unitPrice} đã gồm tùy chọn. {@code service}: không có tồn. {@code parts}: hàng trong một
   * combo, rỗng nếu không phải combo. {@code warrantyMonths}: trống là không ghi serial
   * (docs/specs/INV-11).
   */
  record Quote(
      UUID itemId,
      String name,
      long unitPrice,
      boolean service,
      List<QuotedOption> options,
      List<QuotedPart> parts,
      @Nullable Integer warrantyMonths,
      @Nullable Weighed weighed,
      @Nullable GroupPrice groupPrice) {
    /** Giá đã hứa với khách từ trước, dù danh sách hàng vừa đổi. */
    public Quote at(long agreedPrice) {
      return new Quote(
          itemId, name, agreedPrice, service, options, parts, warrantyMonths, weighed, null);
    }

    /** Những dòng nhỏ hiện dưới tên mặt hàng: mặt hàng trong combo rồi tới tùy chọn. */
    public List<String> details() {
      return Stream.concat(
              parts.stream().map(QuotedPart::label), options.stream().map(QuotedOption::name))
          .toList();
    }
  }

  /** Một lần cân; {@code rate} là giá một đơn vị. {@code unitPrice} đã là tiền của cả lần cân. */
  record Weighed(int measured, Measure measure, long rate) {}

  /** Có khi và chỉ khi giá nhóm khách rẻ hơn (docs/specs/CAT-11). {@code saved}: bớt mỗi phần. */
  record GroupPrice(String group, long saved) {}

  record QuotedPart(UUID itemId, String name, int quantity) {
    public String label() {
      return quantity == 1 ? name : quantity + " × " + name;
    }
  }

  record QuotedOption(UUID id, String name, long price) {}

  /** Danh sách hàng khách được xem. Nơi gọi đã biết cửa hàng này đúng là nơi khách đang mua. */
  GuestMenu forGuests(UUID storeId, SalesChannel channel);

  /**
   * Trả báo giá theo đúng thứ tự hỏi. Chỉ cần một mặt hàng không bán được thì từ chối tất cả và nêu
   * tên mặt hàng. Kênh không có giá riêng thì theo giá cửa hàng. Nơi gọi tự kiểm quyền vào cửa
   * hàng. {@code priceGroupId}: nhóm giá của khách, trống là giá thường; nhóm đã tắt cũng là giá
   * thường.
   */
  List<Quote> quote(
      UUID storeId, SalesChannel channel, List<Choice> choices, @Nullable UUID priceGroupId);

  /** Theo giá thường. */
  default List<Quote> quote(UUID storeId, SalesChannel channel, List<Choice> choices) {
    return quote(storeId, channel, choices, null);
  }

  /**
   * Như {@link #quote}, thêm giờ bán: khách không tự gọi được mặt hàng ngoài giờ, nhân viên thì
   * được.
   */
  List<Quote> quoteForGuests(UUID storeId, SalesChannel channel, List<Choice> choices);
}
