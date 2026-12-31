package vn.omnistock.printing.internal;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.printing.PrintKind;

final class PrintViews {
  /**
   * @param number lần in thứ mấy của chứng từ này; từ 2 thì phiếu phải ghi "BẢN IN LẠI"
   * @param day ngày kinh doanh của ca, với phiếu đóng ca và phiếu thu chi
   * @param printedBy tên người in
   */
  record PrintView(
      UUID id,
      PrintKind kind,
      UUID documentId,
      @Nullable UUID orderId,
      @Nullable String part,
      String title,
      @Nullable LocalDate day,
      int number,
      String printedBy,
      Instant printedAt) {}

  record PrintPerson(UUID userId, String name) {}

  /** {@code people}: những người đã in ở cửa hàng này trong 90 ngày, để lọc. */
  record PrintLogView(List<PrintView> prints, List<PrintPerson> people) {}

  /**
   * @param parts các dòng loại phiếu này tắt được
   * @param layout bố cục đang in; trống với phiếu nội bộ
   * @param standard các khối có sẵn, đủ và đúng thứ tự ban đầu
   * @param required các khối không bỏ được
   * @param variables các biến chèn được vào dòng chữ
   * @param version 0 khi cửa hàng chưa sửa mẫu này
   */
  record PrintTemplateView(
      PrintKind kind,
      Paper paper,
      List<PrintPart> parts,
      List<PrintPart> hidden,
      List<LayoutBlock> layout,
      List<LayoutBlock.Type> standard,
      List<LayoutBlock.Type> required,
      List<String> variables,
      int version) {}

  private PrintViews() {}
}
