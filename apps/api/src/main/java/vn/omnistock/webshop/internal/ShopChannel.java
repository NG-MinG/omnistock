package vn.omnistock.webshop.internal;

import vn.omnistock.catalog.SalesChannel;

/**
 * Nơi khách tới từ đó: đường dẫn của trang đặt hàng, hoặc tin nhắn (docs/specs/CHN-9). Khách đổi
 * được trên đường dẫn, nên chỉ gồm các kênh mà giá đã công khai.
 */
enum ShopChannel {
  WEB(SalesChannel.WEB),
  FACEBOOK(SalesChannel.FACEBOOK),
  ZALO(SalesChannel.ZALO);

  private final SalesChannel sales;

  ShopChannel(SalesChannel sales) {
    this.sales = sales;
  }

  SalesChannel sales() {
    return sales;
  }
}
