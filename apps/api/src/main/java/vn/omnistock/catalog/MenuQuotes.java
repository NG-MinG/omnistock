package vn.omnistock.catalog;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;

/** Báo giá món đang bán tại một cửa hàng, để nơi gọi chụp vào đơn. */
public interface MenuQuotes {
  /**
   * {@code quantity} chỉ để xét giá sỉ (docs/specs/CAT-10). {@code measured}: số cân, bắt buộc với
   * món bán theo cân (docs/specs/CAT-12).
   */
  record Choice(UUID itemId, List<UUID> optionIds, int quantity, @Nullable Integer measured) {
    /** Khách tự gọi thì không áp giá sỉ. */
    public Choice(UUID itemId, List<UUID> optionIds) {
      this(itemId, optionIds, 1, null);
    }
  }

  /**
   * {@code unitPrice} đã gồm tùy chọn. {@code goods}: bán nguyên món, không qua bếp. {@code
   * service}: là {@code goods} nhưng không có tồn. {@code parts}: các món trong một combo, rỗng nếu
   * là món thường. {@code station}: nơi làm, trống là không chia. {@code warrantyMonths}: trống là
   * không ghi serial (docs/specs/INV-11).
   */
  record Quote(
      UUID itemId,
      String name,
      long unitPrice,
      boolean goods,
      boolean service,
      List<QuotedOption> options,
      List<QuotedPart> parts,
      @Nullable String station,
      @Nullable Integer warrantyMonths,
      @Nullable Weighed weighed,
      @Nullable GroupPrice groupPrice,
      @Nullable InTicket inTicket) {
    /** Giá đã hứa với khách từ trước, dù thực đơn hay vé của bàn vừa đổi. */
    public Quote at(long agreedPrice, @Nullable InTicket agreedInTicket) {
      return new Quote(
          itemId,
          name,
          agreedPrice,
          goods,
          service,
          options,
          parts,
          station,
          warrantyMonths,
          weighed,
          null,
          agreedInTicket);
    }

    /** Những dòng nhỏ hiện dưới tên món: món trong combo rồi tới tùy chọn. */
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

  /** Vé buffet của bàn lúc này (docs/specs/DIN-9). {@code taking}: chưa tới giờ ngừng nhận món. */
  record Buffet(UUID planId, Set<UUID> categoryIds, boolean taking) {
    public Buffet {
      categoryIds = Set.copyOf(categoryIds);
    }
  }

  /** Món theo vé: {@code unitPrice} chỉ còn tiền tùy chọn. {@code listPrice}: giá bán lẻ. */
  record InTicket(UUID planId, long listPrice) {}

  /**
   * Vé đang bán của một loại. {@code cheapest}: giá vé có tiền thấp nhất ở cửa hàng này lúc này, 0
   * nếu mọi vé đều miễn phí.
   */
  record Tickets(
      String plan,
      @Nullable Integer minutes,
      int lastOrderMinutes,
      Set<UUID> categoryIds,
      long cheapest,
      List<Quote> quotes) {
    public Tickets {
      categoryIds = Set.copyOf(categoryIds);
      quotes = List.copyOf(quotes);
    }
  }

  record QuotedPart(UUID itemId, String name, int quantity) {
    public String label() {
      return quantity == 1 ? name : quantity + " × " + name;
    }
  }

  record QuotedOption(UUID id, String name, long price) {}

  /** Thực đơn khách được xem. Nơi gọi đã biết cửa hàng này đúng là nơi khách đang ngồi. */
  GuestMenu forGuests(UUID storeId, SalesChannel channel);

  /**
   * Trả báo giá theo đúng thứ tự hỏi. Chỉ cần một món không bán được thì từ chối tất cả và nêu tên
   * món. Kênh không có giá riêng thì theo giá cửa hàng. Nơi gọi tự kiểm quyền vào cửa hàng. {@code
   * priceGroupId}: nhóm giá của khách, trống là giá thường; nhóm đã tắt cũng là giá thường. {@code
   * buffet}: vé của bàn, trống là không có vé. Vé thì không bao giờ báo giá ở đây.
   */
  List<Quote> quote(
      UUID storeId,
      SalesChannel channel,
      List<Choice> choices,
      @Nullable UUID priceGroupId,
      @Nullable Buffet buffet);

  /** Theo giá thường. */
  default List<Quote> quote(UUID storeId, SalesChannel channel, List<Choice> choices) {
    return quote(storeId, channel, choices, null, null);
  }

  /**
   * Như {@link #quote}, thêm giờ bán: khách không tự gọi được món ngoài giờ, nhân viên thì được.
   */
  List<Quote> quoteForGuests(
      UUID storeId, SalesChannel channel, List<Choice> choices, @Nullable Buffet buffet);

  default List<Quote> quoteForGuests(UUID storeId, SalesChannel channel, List<Choice> choices) {
    return quoteForGuests(storeId, channel, choices, null);
  }

  /** Giá các vé này của một loại đang bán, theo đúng thứ tự hỏi. */
  Tickets tickets(UUID storeId, UUID planId, List<UUID> itemIds);
}
