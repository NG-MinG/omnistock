package vn.omnistock.payment.internal;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Xem trước và kết quả nhập đơn từ file sàn (docs/specs/CHN-7). */
final class ChannelImportViews {
  private ChannelImportViews() {}

  /**
   * @param orders theo thứ tự đã hỏi
   * @param listings theo thứ tự đã hỏi
   * @param lowPercent giá trong file thấp hơn giá kênh từ mức này thì tô lên
   */
  record Preview(List<PreviewOrder> orders, List<PreviewListing> listings, int lowPercent) {}

  /** {@code old}: đặt lâu rồi, kho có thể đã trừ, nên không chọn sẵn. */
  record PreviewOrder(String code, boolean old, @Nullable ExistingOrder existing) {}

  /** {@code orderId} trống là đơn ở cửa hàng khác. {@code returned}: đã trả lại hết tiền. */
  record ExistingOrder(@Nullable UUID orderId, @Nullable String label, boolean returned) {}

  /**
   * @param code gửi lại khi ghép tay
   * @param itemId trống là chưa ghép
   * @param pieces một phần trên sàn là bao nhiêu phần của hàng này
   * @param listPrice giá kênh lúc này của một phần; trống khi chưa ghép hoặc có {@code problem}
   * @param problem vì sao hàng đã ghép mà chưa ghi được
   * @param version có khi đã ghép tay, gửi lại khi sửa
   */
  record PreviewListing(
      String code,
      String label,
      @Nullable UUID itemId,
      @Nullable String itemName,
      int pieces,
      @Nullable Long listPrice,
      @Nullable String problem,
      @Nullable Integer version) {}

  enum ImportState {
    RECORDED,
    /** Mã này đã có từ trước, không đổi gì. */
    ALREADY,
    REFUSED
  }

  /** {@code reason}, {@code message}: có khi và chỉ khi bị từ chối. */
  record ImportResult(
      UUID id,
      String code,
      ImportState state,
      @Nullable UUID orderId,
      @Nullable String label,
      @Nullable String reason,
      @Nullable String message) {}
}
