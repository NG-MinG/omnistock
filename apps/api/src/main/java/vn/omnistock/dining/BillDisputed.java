package vn.omnistock.dining;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Khách ở bàn vừa báo bill sai. Mỗi lượt ngồi chỉ một lần.
 *
 * @param orderId bill chính của bàn
 * @param shown tổng tiền trong máy lúc báo
 * @param asked số tiền khách nói là bị đòi
 * @param people mọi nhân viên từng thao tác trên các bill của bàn
 */
public record BillDisputed(
    UUID storeId,
    UUID orderId,
    BillProblem problem,
    long shown,
    @Nullable Long asked,
    @Nullable String message,
    List<UUID> people) {
  public BillDisputed {
    people = List.copyOf(people);
  }
}
