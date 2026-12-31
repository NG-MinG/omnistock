package vn.omnistock.catalog;

import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/** Hàng hóa vừa được tạo hoặc sửa, để kho có ngay mục tồn cho nó. Phát trong cùng transaction. */
public record GoodsSaved(List<Goods> goods) {
  /**
   * @param packOf hàng gốc nếu đây là thùng; thùng không có tồn riêng
   * @param packSize một thùng bằng bao nhiêu hàng gốc; hàng lẻ là 1
   * @param stockPerUnit bán một đơn vị trừ bao nhiêu đơn vị kho; hàng cân là 1000
   */
  public record Goods(
      UUID itemId,
      String name,
      String unit,
      @Nullable UUID photoId,
      @Nullable UUID packOf,
      int packSize,
      int stockPerUnit) {}
}
