package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.TenantContext;

/** Đăng ký chạy thí điểm (docs/specs/LND-1). Không ghi tên, số điện thoại vào log. */
@Slf4j
@Service
@RequiredArgsConstructor
class PilotRequests {
  static final int SHOWN = 200;

  record PilotRequestView(
      UUID id,
      String name,
      String phone,
      String trade,
      @Nullable String shopSize,
      @Nullable String note,
      Instant createdAt,
      PilotRequest.@Nullable Outcome outcome,
      @Nullable String outcomeNote,
      @Nullable Instant handledAt,
      int version) {
    private static PilotRequestView of(PilotRequest r) {
      return new PilotRequestView(
          r.id(),
          r.name(),
          r.phone(),
          r.trade(),
          r.shopSize(),
          r.note(),
          r.createdAt(),
          r.outcome(),
          r.outcomeNote(),
          r.handledAt(),
          r.version());
    }
  }

  record NewPilotRequest(
      UUID id,
      String name,
      String phone,
      String trade,
      @Nullable String shopSize,
      @Nullable String note,
      String consentVersion) {}

  private final PilotRequestRepository requests;
  private final TransactionTemplate transaction;

  /** Gửi lại cùng mã thì giữ dòng đầu; không cho người gửi biết là đã có. */
  void add(NewPilotRequest r) {
    transaction.executeWithoutResult(s ->
        requests.add(
            r.id(),
            r.name().strip(),
            r.phone(),
            r.trade().strip(),
            blankToNull(r.shopSize()),
            blankToNull(r.note()),
            r.consentVersion()));
  }

  List<PilotRequestView> list(UUID operatorId) {
    return TenantContext.<List<PilotRequest>, RuntimeException>callAsOperator(
            operatorId, () -> requests.findWaitingFirst(Limit.of(SHOWN)))
        .stream()
        .map(PilotRequestView::of)
        .toList();
  }

  void recordOutcome(
      UUID operatorId, UUID id, PilotRequest.Outcome outcome, @Nullable String note, int version) {
    asOperator(
        operatorId,
        () -> {
          var request = requests.findById(id).orElseThrow(BusinessException::notFound);
          if (request.version() != version) {
            throw BusinessException.conflict(
                "EDIT_CONFLICT", "Người khác vừa ghi kết quả cho đăng ký này, hãy tải lại");
          }
          request.recordOutcome(outcome, blankToNull(note), operatorId, Instant.now());
        });
  }

  void delete(UUID operatorId, UUID id) {
    asOperator(operatorId, () -> requests.findById(id).ifPresent(requests::delete));
    log.info("Người vận hành {} xóa đăng ký thí điểm {}", operatorId, id);
  }

  @Scheduled(cron = "${omnistock.pilot.purge-cron:0 30 20 * * *}")
  void purgeExpired() {
    var gone = transaction.execute(s -> requests.purgeExpired());
    log.info("Đã xóa {} đăng ký thí điểm quá hạn giữ", gone);
  }

  private void asOperator(UUID operatorId, Runnable work) {
    TenantContext.<Void, RuntimeException>callAsOperator(
        operatorId,
        () -> {
          transaction.executeWithoutResult(s -> work.run());
          return null;
        });
  }

  private static @Nullable String blankToNull(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
