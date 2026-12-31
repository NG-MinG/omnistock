package vn.omnistock.webshop.internal;

import org.jspecify.annotations.Nullable;
import org.springframework.web.util.HtmlUtils;

/**
 * Trang nhỏ cho Facebook, Zalo đọc thẻ xem trước rồi đưa người thật sang trang đặt hàng
 * (docs/specs/CHN-9). Tên và mô tả do cửa hàng gõ nên luôn được thoát; không có script.
 *
 * @param target đường dẫn trong cùng tên miền, do máy chủ ghép từ giá trị đã kiểm
 * @param url địa chỉ của chính trang này; trống khi chưa cấu hình tên miền
 */
record ShareCard(
    String title,
    @Nullable String description,
    @Nullable String image,
    @Nullable String url,
    String target) {
  private static final int LONGEST = 200;

  String html() {
    var head = new StringBuilder();
    meta(head, "og:type", "website");
    meta(head, "og:locale", "vi_VN");
    meta(head, "og:title", title);
    meta(head, "og:description", description == null ? null : shorten(description));
    meta(head, "og:image", image);
    meta(head, "og:url", url);
    return """
    <!doctype html>
    <html lang="vi">
    <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>%1$s</title>
    %2$s<meta http-equiv="refresh" content="0;url=%3$s">
    </head>
    <body><p><a href="%3$s">Mở trang %1$s</a></p></body>
    </html>
    """
        .formatted(escape(title), head, escape(target));
  }

  private static void meta(StringBuilder head, String name, @Nullable String value) {
    if (value != null) {
      head.append("<meta property=\"%s\" content=\"%s\">\n".formatted(name, escape(value)));
    }
  }

  private static String shorten(String text) {
    var line = text.strip().replaceAll("\\s+", " ");
    return line.codePointCount(0, line.length()) <= LONGEST
        ? line
        : line.substring(0, line.offsetByCodePoints(0, LONGEST - 1)) + "…";
  }

  private static String escape(String text) {
    return HtmlUtils.htmlEscape(text, "UTF-8");
  }
}
