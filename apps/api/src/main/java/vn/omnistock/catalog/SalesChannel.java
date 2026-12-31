package vn.omnistock.catalog;

import lombok.RequiredArgsConstructor;

/** Nơi khách đặt mua (docs/specs/CHN-0). */
@RequiredArgsConstructor
public enum SalesChannel {
  /** Tại cửa hàng: ở quầy, gọi điện. */
  DIRECT("Tại cửa hàng", false),
  /** Trang đặt hàng của chính cửa hàng (docs/specs/ORD-3). */
  WEB("Web", false),
  ZALO("Zalo", false),
  FACEBOOK("Facebook", false),
  SHOPEE("Shopee", true),
  TIKTOK_SHOP("TikTok Shop", true),
  LAZADA("Lazada", true);

  private final String title;
  private final boolean marketplace;

  /** Bán với giá tại cửa hàng, không đặt giá riêng được. */
  public boolean atShop() {
    return this == DIRECT;
  }

  public String title() {
    return title;
  }

  /** Đơn nhân viên lập thì áp giá sỉ. Giá sàn do sàn chốt; khách tự đặt thì theo giá đã thấy. */
  public boolean wholesale() {
    return !marketplace && this != WEB;
  }

  /** Sàn thu tiền của khách rồi trả cửa hàng sau, và mỗi đơn có mã trên sàn. */
  public boolean marketplace() {
    return marketplace;
  }
}
