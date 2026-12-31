package vn.omnistock.tenancy;

/**
 * Khách không đăng nhập. Cả hai giá trị đều do khách gửi lên: chúng chỉ để tìm cửa hàng, tìm phiếu
 * và nhận ra lại cùng một điện thoại, không phải bằng chứng về quyền.
 *
 * @param secret phần ngẫu nhiên trong mã trang đặt hàng hoặc mã trên phiếu
 * @param deviceHash băm SHA-256 của khóa riêng từng điện thoại
 */
public record Guest(String secret, String deviceHash) {}
