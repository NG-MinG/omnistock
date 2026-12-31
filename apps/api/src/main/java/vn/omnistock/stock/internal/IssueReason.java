package vn.omnistock.stock.internal;

enum IssueReason {
  SPOILED,
  EXPIRED,
  BROKEN,
  LOST,
  INTERNAL_USE,
  /** Trả nhà cung cấp: hàng không mất, nợ giảm khi ghi giá phiếu. */
  RETURNED,
  OTHER;

  StockEntry.Kind entryKind() {
    return switch (this) {
      case INTERNAL_USE -> StockEntry.Kind.USED;
      case RETURNED -> StockEntry.Kind.RETURNED;
      case SPOILED, EXPIRED, BROKEN, LOST, OTHER -> StockEntry.Kind.WRITTEN_OFF;
    };
  }
}
