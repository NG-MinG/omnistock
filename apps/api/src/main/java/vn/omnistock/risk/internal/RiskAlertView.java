package vn.omnistock.risk.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.risk.internal.RiskAlert.Outcome;
import vn.omnistock.risk.internal.RiskAlert.Rule;

/**
 * @param orderId đơn liên quan, có ở các luật xét theo đơn
 * @param stockItem vật tư bị hao, khi đó {@code amount} là số lượng chứ không phải tiền
 * @param customer tên khách tích điểm hoặc mua giá nhóm nhiều lần, {@code hits} bill trong một ngày
 * @param people tên người liên quan, hoặc người báo tin nếu họ cho hiện tên
 * @param usual tính bằng phần nghìn: tỷ lệ thường gặp ở cửa hàng, hoặc tỷ lệ hao của vật tư, hoặc
 *     mức thấp hơn giá kênh nhiều nhất trong {@code hits} đơn của một lần nhập
 */
record RiskAlertView(
    UUID id,
    Rule rule,
    @Nullable UUID orderId,
    @Nullable String orderLabel,
    @Nullable StockItem stockItem,
    @Nullable String customer,
    List<String> people,
    long amount,
    int hits,
    int sample,
    int usual,
    @Nullable String message,
    Instant raisedAt,
    @Nullable Conclusion conclusion) {
  record StockItem(String name, String unit) {}

  record Conclusion(Outcome outcome, @Nullable String note, String by, Instant at) {}
}
