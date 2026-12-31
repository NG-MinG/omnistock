package vn.omnistock.customer;

import java.util.Collection;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Khách và sổ nợ, cho module giữ tiền. Nơi gọi đã kiểm quyền và cửa hàng; mọi lệnh ghi chạy trong
 * transaction của nơi gọi và giữ khóa khách tới lúc commit. Khóa đơn và ca trước.
 */
public interface Customers {
  /**
   * @param phone đã che, chỉ còn 3 số cuối
   * @param overdue có khoản nợ quá hạn
   */
  record Member(UUID id, String name, @Nullable String phone, boolean overdue) {}

  /** Rỗng nếu không có, hoặc đã xóa thông tin. */
  Optional<Member> find(UUID customerId);

  /** Như {@link #find}, giữ khóa khách tới lúc commit. */
  Optional<Member> lock(UUID customerId);

  /** Số vừa gõ đúng là số của khách này. */
  boolean hasPhone(UUID customerId, String typed);

  /** Thông tin xuất hóa đơn đã lưu ở hồ sơ, để khỏi hỏi lại khách. */
  record Billing(
      String name,
      @Nullable String companyName,
      @Nullable String taxCode,
      @Nullable String address,
      @Nullable String email) {}

  Optional<Billing> billing(UUID customerId);

  Map<UUID, String> names(Collection<UUID> customerIds);

  /** Đang nợ bao nhiêu, không khóa. */
  long debt(UUID customerId);

  /** Khách nợ thêm tiền của một bill. Vượt hạn mức hoặc quá hạn thì từ chối. */
  void charge(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount);

  /** Khách đã đưa tiền mặt trả nợ. */
  void paid(CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, long amount);

  /** Hàng của bill nợ được trả lại. Khách không còn nợ chừng đó thì từ chối. */
  void returned(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount);

  /** Phần nợ vừa trừ bằng {@link #returned} chuyển sang đơn đổi: không tăng nợ, không xét hạn. */
  void moved(
      CurrentUser user, UUID storeId, UUID customerId, UUID sourceId, UUID orderId, long amount);
}
