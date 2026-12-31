package vn.omnistock.catalog.internal;

import java.text.Normalizer;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.MarketItems.Listing;

/**
 * Khóa ghép của một mặt hàng trên sàn. Không có mã thì dùng tên kèm phân loại; hai loại khóa có đầu
 * khác nhau để một cái tên không bao giờ trùng với mã của hàng khác.
 */
record ListingKey(String code, String label, @Nullable String sku) {
  static final String PATTERN = "(sku|ten):.+";

  static ListingKey of(Listing listing) {
    var sku = clean(listing.sku());
    var name =
        Stream.of(clean(listing.name()), clean(listing.variant()))
            .filter(Objects::nonNull)
            .collect(Collectors.joining(" / "));
    return sku == null
        ? new ListingKey("ten:" + name, name, null)
        : new ListingKey("sku:" + sku, name.isEmpty() ? sku : name, sku);
  }

  /** Cùng một chữ có dấu gõ hai kiểu, hay thừa dấu cách, vẫn là một. Giữ nguyên hoa thường. */
  static @Nullable String clean(@Nullable String text) {
    if (text == null) {
      return null;
    }
    var clean =
        Normalizer.normalize(text, Normalizer.Form.NFC)
            .replaceAll("[\\s\\p{Z}\\p{Cc}]+", " ")
            .strip();
    return clean.isEmpty() ? null : clean;
  }
}
