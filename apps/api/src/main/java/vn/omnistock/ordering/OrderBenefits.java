package vn.omnistock.ordering;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.CurrentUser;

/**
 * Voucher và điểm của khách nhìn từ phía đơn: là khoản giảm toàn đơn, qua cùng bước duyệt với giảm
 * giá. Nơi gọi đã kiểm quyền và cửa hàng.
 */
public interface OrderBenefits {
  /**
   * @param dishes tiền món sau khi trừ món tặng, trước mọi khoản giảm toàn đơn
   * @param net tiền món sau mọi khoản giảm đang có hiệu lực
   * @param dishesByItem {@code dishes} chia theo món
   * @param paid {@code net} chia theo món
   * @param memberPriced có món tính theo giá nhóm của khách
   */
  record Bill(
      boolean open,
      long dishes,
      long net,
      Map<UUID, Long> dishesByItem,
      List<PaidItem> paid,
      SalesChannel channel,
      boolean memberPriced) {
    public Bill {
      dishesByItem = Map.copyOf(dishesByItem);
      paid = List.copyOf(paid);
    }
  }

  /**
   * @param amount số tiền giảm, hoặc nhiều nhất bấy nhiêu nếu giảm theo {@code percent}
   * @param itemIds chỉ giảm trên các món này; rỗng là mọi món
   */
  record VoucherTerms(
      String code, @Nullable Integer percent, long amount, long minSubtotal, List<UUID> itemIds) {
    public VoucherTerms {
      itemIds = List.copyOf(itemIds);
    }
  }

  Bill find(UUID storeId, UUID orderId);

  /** Giữ khóa đơn tới lúc commit. */
  Bill lock(UUID storeId, UUID orderId);

  /**
   * Gửi lại cùng ID và nội dung thì không thêm gì.
   *
   * @return true nếu còn chờ người khác duyệt nên bill chưa giảm
   */
  boolean useVoucher(CurrentUser user, UUID storeId, UUID orderId, UUID id, VoucherTerms voucher);

  /**
   * Như {@link #useVoucher}; 1 điểm giảm 1 đồng.
   *
   * @param billPercent điểm trả nhiều nhất bấy nhiêu phần trăm tiền món, kể cả khi bill bớt món sau
   *     đó
   */
  boolean usePoints(
      CurrentUser user, UUID storeId, UUID orderId, UUID id, long points, int billPercent);
}
