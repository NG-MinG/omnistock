package vn.omnistock.printing;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.CurrentUser;

/** Module giữ chứng từ tự quyết ai được in nó và lúc nào; module in chỉ ghi sổ. */
public interface PrintSource {
  Set<PrintKind> kinds();

  /**
   * Kiểm quyền rồi mới tìm chứng từ, và đánh dấu đã in nếu chứng từ có giữ dấu đó. Chạy trong
   * transaction ghi sổ.
   *
   * @param part khu bếp; loại khác luôn trống
   */
  Printed print(
      CurrentUser user, UUID storeId, PrintKind kind, UUID documentId, @Nullable String part);

  /** Tên đọc lúc xem, không chép vào sổ: tên đơn có thể có tên khách. */
  Map<UUID, Document> documents(PrintKind kind, Collection<UUID> documentIds);

  /**
   * @param day ngày kinh doanh để mở lại, với chứng từ chỉ xem được theo ngày
   */
  record Document(String title, @Nullable LocalDate day) {
    public Document(String title) {
      this(title, null);
    }
  }

  /**
   * @param orderId đơn để mở từ sổ
   * @param number lần in, khi chứng từ tự đếm; trống thì sổ đếm
   */
  record Printed(@Nullable UUID orderId, @Nullable Integer number) {}
}
