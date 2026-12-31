package vn.omnistock.ordering;

import java.time.LocalDate;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/**
 * Người làm dịch vụ mà nhân viên ghi trên đơn. Module giữ danh sách người làm cài đặt, vì module đó
 * đã phụ thuộc vào đơn (docs/specs/SVC-2).
 */
public interface ServicePeople {
  /**
   * @param percent mức hoa hồng chung đang đặt
   * @param rates mức riêng theo dịch vụ
   */
  record Person(UUID id, String name, int percent, Map<UUID, Integer> rates) {
    public Person {
      rates = Map.copyOf(rates);
    }

    public int percentFor(UUID itemId) {
      return rates.getOrDefault(itemId, percent);
    }
  }

  /** Đủ mọi người đã hỏi. Người không có ở cửa hàng này, hoặc đã ngừng làm, thì từ chối. */
  Map<UUID, Person> find(UUID storeId, Collection<UUID> ids);

  /**
   * Khóa những người này rồi từ chối nếu ai đã được trả hoa hồng của ngày {@code date}
   * (docs/specs/SVC-4).
   */
  void requireUnpaid(UUID storeId, Collection<UUID> ids, LocalDate date);

  /**
   * Khóa lịch hẹn để lập đơn cho nó; hai quầy cùng tính một lịch thì người sau phải chờ. Khách chưa
   * tới, hoặc lịch của cửa hàng khác, thì từ chối (docs/specs/SVC-1).
   */
  void lockArrived(UUID storeId, UUID appointmentId);
}
