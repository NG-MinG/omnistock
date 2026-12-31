package vn.omnistock.error;

import lombok.Getter;

/**
 * Yêu cầu bị từ chối vì quy tắc nghiệp vụ. Service ném lỗi này, không biết gì về HTTP. {@code code}
 * cố định để client xử lý theo từng lỗi; {@code message} là câu tiếng Việt hiển thị được cho người
 * dùng, nên không chứa ID hay dữ liệu cá nhân. Thiếu quyền thì dùng AccessDeniedException.
 */
@Getter
public final class BusinessException extends RuntimeException {
  public enum Kind {
    INVALID,
    NOT_FOUND,
    FORBIDDEN,
    CONFLICT
  }

  private final Kind kind;
  private final String code;

  private BusinessException(Kind kind, String code, String message) {
    super(message);
    this.kind = kind;
    this.code = code;
  }

  public static BusinessException invalid(String code, String message) {
    return new BusinessException(Kind.INVALID, code, message);
  }

  public static BusinessException conflict(String code, String message) {
    return new BusinessException(Kind.CONFLICT, code, message);
  }

  public static BusinessException notFound(String code, String message) {
    return new BusinessException(Kind.NOT_FOUND, code, message);
  }

  /** Người này có quyền nhưng mới qua một lớp. Web dựa vào {@code code} để đưa đi xác thực tiếp. */
  public static BusinessException secondFactorRequired() {
    return new BusinessException(
        Kind.FORBIDDEN, "SECOND_FACTOR_REQUIRED", "Cần xác thực hai lớp để làm việc này");
  }

  /** Người này làm được việc đó nói chung, chỉ riêng lần này phải là chủ quán. */
  public static BusinessException ownerOnly(String code, String message) {
    return new BusinessException(Kind.FORBIDDEN, code, message);
  }

  /** Chỉ trả cho người đang làm ở quán. Không nêu lý do khóa (docs/specs/TEN-5). */
  public static BusinessException tenantSuspended() {
    return new BusinessException(
        Kind.FORBIDDEN, "TENANT_SUSPENDED", "Quán đang tạm khóa. Liên hệ Omnistock để mở lại");
  }

  /** Quá hạn gói cước: làm nốt việc dở và xem được, không mở việc mới (docs/specs/TEN-4). */
  public static BusinessException planExpired() {
    return new BusinessException(
        Kind.FORBIDDEN,
        "PLAN_EXPIRED",
        "Gói Omnistock đã hết hạn. Vẫn xem và làm xong việc đang dở được, chưa mở việc mới được");
  }

  /** Khách không cần biết quán nợ ai. */
  public static BusinessException shopPaused() {
    return conflict(
        "SHOP_PAUSED", "Quán tạm ngừng nhận đặt qua điện thoại. Bạn gọi nhân viên giúp nhé");
  }

  /** Đại lý đang vào xem để hỗ trợ (docs/specs/PAR-2). */
  public static BusinessException supportViewOnly() {
    return new BusinessException(
        Kind.FORBIDDEN, "SUPPORT_VIEW_ONLY", "Bạn đang vào xem để hỗ trợ, không sửa được");
  }

  /** Mã sai, bàn đã ngừng dùng và quán bị khóa trả lời như nhau, ở cả bộ lọc lẫn service. */
  public static BusinessException unknownTableCode() {
    return notFound(
        "TABLE_CODE_INVALID", "Mã bàn không còn dùng được. Nhờ nhân viên giúp bạn gọi món");
  }

  /** Như {@link #unknownTableCode}, cho trang đặt hàng. */
  public static BusinessException unknownShopCode() {
    return notFound("SHOP_CODE_INVALID", "Đường dẫn đặt hàng này không còn dùng được");
  }

  /** Như {@link #unknownTableCode}, cho mã QR trên phiếu. */
  public static BusinessException unknownBillCode() {
    return notFound(
        "BILL_CODE_INVALID", "Mã trên phiếu này không còn dùng được. Nhờ quán giúp bạn");
  }

  /** Dùng cho cả "không có" và "không thuộc về bạn", để không lộ ID nào có thật. */
  public static BusinessException notFound() {
    return notFound("NOT_FOUND", "Không tìm thấy");
  }
}
