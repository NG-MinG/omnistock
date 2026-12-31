package vn.omnistock.webshop.internal;

import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.webshop.internal.MapProvider.Suggestion;
import vn.omnistock.webshop.internal.WebShop.Place;

/** Chủ, quản lý tìm vị trí cửa hàng và thử quãng đường trước khi lưu. Không mở transaction dài. */
@Service
@RequiredArgsConstructor
class StorePlaceService {
  private final MapService maps;
  private final StoreDirectory stores;
  private final TransactionTemplate transaction;

  List<Suggestion> search(CurrentUser user, UUID storeId, String text, String region) {
    return asManager(user, storeId, () -> maps.search(storeId, text, region));
  }

  Place locate(CurrentUser user, UUID storeId, String placeId) {
    return asManager(user, storeId, () -> found(storeId, placeId));
  }

  DistanceCheck check(CurrentUser user, UUID storeId, Place from, String placeId) {
    return asManager(
        user,
        storeId,
        () -> {
          var to = found(storeId, placeId);
          int metres =
              maps.distance(storeId, from, to)
                  .orElseThrow(() ->
                      BusinessException.conflict("NO_ROUTE", "Không có đường tới địa chỉ này"));
          return new DistanceCheck(to.label(), metres);
        });
  }

  private Place found(UUID storeId, String placeId) {
    return maps.locate(storeId, placeId)
        .orElseThrow(() ->
            BusinessException.conflict("PLACE_GONE", "Không tìm thấy địa chỉ này, hãy chọn lại"));
  }

  private <T> T asManager(CurrentUser user, UUID storeId, Supplier<T> question) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.WEB_SHOP);
    transaction.executeWithoutResult(s -> stores.requireAccess(user, storeId));
    try {
      return question.get();
    } catch (MapUnavailableException e) {
      throw BusinessException.conflict(
          "MAPS_UNAVAILABLE", "Bản đồ chưa trả lời được hoặc đã hết lượt hôm nay, hãy thử lại sau");
    }
  }
}
