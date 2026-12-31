package vn.omnistock.webshop.internal;

import java.util.List;
import java.util.Optional;
import vn.omnistock.webshop.internal.WebShop.Place;

/**
 * Dịch vụ bản đồ (docs/specs/ORD-5). Đổi nhà cung cấp là viết thêm một lớp. Mọi hàm gọi ra mạng nên
 * không được gọi trong transaction; không trả lời được thì ném {@link MapUnavailableException}.
 */
interface MapProvider {
  record Suggestion(String id, String label) {}

  /** Tên để ghi cho khách biết địa chỉ được gửi cho ai. */
  String name();

  List<Suggestion> search(String text);

  /** Trống: không có địa chỉ nào mang mã này. */
  Optional<Place> locate(String id);

  /** Đường xe máy, tính bằng mét. Trống: không có đường tới. */
  Optional<Integer> distance(Place from, Place to);
}
