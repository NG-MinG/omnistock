package vn.omnistock.stock.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ApprovalStatus;

/** Những gì API kho trả ra. Trường {@code null} vì người xem không được biết số sổ. */
final class StockViews {
  enum LevelState {
    OK,
    LOW,
    OUT
  }

  /** Quét mã này là {@code quantity} đơn vị của một mục kho; mã trên thùng thì nhiều hơn 1. */
  record StockBarcode(String code, UUID stockItemId, long quantity) {}

  /** Quy cách lớn hơn đơn vị sổ, như hộp 100 viên. */
  record StockPack(String unit, long size) {}

  /**
   * @param unitCost giá vốn bình quân, phần nghìn đồng một đơn vị; trống là chưa ghi giá
   * @param packs quy cách lớn đứng trước
   */
  record StockLevelView(
      UUID id,
      String name,
      String unit,
      long lowAt,
      boolean active,
      @Nullable UUID photoId,
      boolean tracksExpiry,
      @Nullable Integer version,
      LevelState state,
      @Nullable Long onHand,
      @Nullable Long unitCost,
      List<StockPack> packs) {}

  /** {@code balance}: tồn ngay sau dòng này. */
  record StockCardEntry(
      long id,
      StockEntry.Kind kind,
      long quantity,
      long balance,
      @Nullable IssueReason reason,
      @Nullable String note,
      @Nullable String by,
      Instant at) {}

  record StockCard(long onHand, List<StockCardEntry> entries) {}

  /**
   * Mọi số đều dương, trừ hai số: {@code counted} âm là đếm thiếu so với sổ, gồm cả phần thiếu khi
   * nhận hàng chuyển; {@code transferred} âm là chuyển đi nhiều hơn chuyển đến. {@code received} đã
   * trừ hàng trả nhà cung cấp.
   *
   * @param lostCost giá vốn ước tính của hàng hao hụt và đếm thiếu; trống khi chưa biết giá
   */
  record StockReportRow(
      UUID id,
      String name,
      String unit,
      long received,
      long sold,
      long writtenOff,
      long used,
      long counted,
      long transferred,
      @Nullable Long lostCost,
      @Nullable UUID photoId) {}

  /**
   * Các số tiền chỉ chủ và quản lý thấy.
   *
   * @param orderedQuantity số đã đặt, khi phiếu nhận theo đơn
   * @param amount thành tiền đã ghi
   * @param expectedAmount thành tiền theo giá trên đơn đặt
   * @param usualAmount thành tiền theo giá vốn bình quân hiện tại, để thấy giá lạ
   */
  record StockDocumentLineView(
      UUID stockItemId,
      String name,
      String unit,
      long quantity,
      @Nullable Long book,
      @Nullable UUID photoId,
      @Nullable Long orderedQuantity,
      @Nullable Long amount,
      @Nullable Long expectedAmount,
      @Nullable Long usualAmount) {}

  /** {@code billId}, {@code total}: bản giá đang có hiệu lực. */
  record StockDocumentView(
      UUID id,
      StockDocument.Kind kind,
      @Nullable IssueReason reason,
      @Nullable String note,
      @Nullable UUID photoId,
      @Nullable UUID supplierId,
      @Nullable String supplier,
      @Nullable UUID billId,
      @Nullable Long total,
      boolean needsBill,
      ApprovalStatus status,
      List<StockDocumentLineView> lines,
      String createdBy,
      Instant createdAt,
      @Nullable String decidedBy,
      boolean canDecide) {}

  /** {@code left}: số ước tính còn lại, coi như đợt gần hết hạn ra trước. */
  record StockBatchView(
      UUID id,
      UUID stockItemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      LocalDate expiresOn,
      @Nullable String lot,
      @Nullable Long left) {}

  enum LotSource {
    RECEIVED,
    TRANSFERRED,
    NOTED
  }

  /**
   * Một đợt mang số lô đang tìm.
   *
   * @param quantity số lúc ghi
   * @param left ước còn; đợt đã hết hoặc đã bỏ là 0
   * @param from nhà cung cấp hoặc cửa hàng gửi; trống khi không biết
   */
  record StockLotView(
      UUID id,
      UUID storeId,
      String storeName,
      UUID stockItemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      String lot,
      LocalDate expiresOn,
      long quantity,
      long left,
      boolean removed,
      LotSource source,
      @Nullable String from,
      Instant notedAt) {}

  record StockDestination(UUID id, String name) {}

  /**
   * @param sent trống khi người xem sắp phải đếm
   * @param received trống khi chưa nhận
   */
  record StockTransferLineView(
      UUID stockItemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      @Nullable Long sent,
      @Nullable Long received) {}

  /** {@code closedBy}: người nhận hoặc người hủy. */
  record StockTransferView(
      UUID id,
      UUID fromStoreId,
      String fromStore,
      UUID toStoreId,
      String toStore,
      @Nullable String note,
      StockTransfer.TransferStatus status,
      List<StockTransferLineView> lines,
      String sentBy,
      Instant sentAt,
      @Nullable String closedBy,
      @Nullable Instant closedAt,
      boolean canReceive,
      boolean canCancel) {}

  /** {@code destinations}: các cửa hàng khác của cửa hàng; rỗng thì không có gì để chuyển. */
  record StockTransfers(List<StockDestination> destinations, List<StockTransferView> transfers) {}

  private StockViews() {}
}
