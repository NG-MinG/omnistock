package vn.omnistock.audit.internal;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import software.amazon.awssdk.core.exception.SdkException;

/**
 * Mỗi giờ chép băm cuối của từng cửa hàng ra kho không xóa được, để người có toàn quyền database
 * không lặng lẽ viết lại nhật ký được. Đối chiếu: {@link AuditCheck}. Quy tắc: docs/specs/RSK-1.
 */
@Slf4j
@RequiredArgsConstructor
class AuditAnchor {
  private final HeadReader reader;
  private final AnchorVault vault;
  private final Duration keep;

  /**
   * Lần neo thành công gần nhất của máy này; khởi động lại thì trống nên neo lại đủ mọi cửa hàng.
   */
  private Map<UUID, Head> anchored = Map.of();

  @Scheduled(cron = "${omnistock.audit.anchor.cron:0 0 * * * *}")
  void hourly() {
    try {
      anchor();
    } catch (SdkException e) {
      // Phần chưa neo sẽ đi cùng lần sau. Nếu hỏng mãi thì chương trình đối chiếu báo ANCHOR_STALE.
      log.error("Chưa neo được nhật ký ra kho ngoài", e);
    }
  }

  synchronized void anchor() {
    var heads = reader.heads();
    var changed = heads.stream().filter(h -> !h.equals(anchored.get(h.tenant()))).toList();
    vault.write(changed, keep);
    anchored = heads.stream().collect(Collectors.toMap(Head::tenant, h -> h));
    log.info("Đã neo nhật ký của {} quán", changed.size());
  }
}
