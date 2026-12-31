package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Đăng ký chạy thí điểm (docs/specs/LND-1). Đường {@code public} không cần đăng nhập, số lần gửi do
 * {@link GuestAccessFilter} giới hạn; đường {@code platform} chỉ cho người vận hành.
 */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PilotRequestController {
  private static final String PLAIN = "\\P{C}*";
  private static final String PLAIN_LINES = "[^\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]*";

  record PilotRequestForm(
      @NotBlank @Size(max = 80) @Pattern(regexp = PLAIN) String name,
      @NotNull @Pattern(regexp = "0\\d{9,10}", message = "Số điện thoại chưa đúng") String phone,
      @NotBlank @Size(max = 60) @Pattern(regexp = PLAIN) String trade,
      @Nullable @Size(max = 40) @Pattern(regexp = PLAIN) String shopSize,
      @Nullable @Size(max = 500) @Pattern(regexp = PLAIN_LINES) String note,
      @NotNull @AssertTrue(message = "Cần đồng ý trước khi gửi") Boolean consent,
      @NotNull @Pattern(regexp = "\\d{4}-\\d{2}-\\d{2}") String consentVersion) {}

  record PilotOutcomeRequest(
      PilotRequest.@NotNull Outcome outcome,
      @Nullable @Size(max = 500) @Pattern(regexp = PLAIN_LINES) String note,
      @NotNull Integer version) {}

  private final PilotRequests requests;

  @PutMapping("/public/pilot-requests/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void sendPilotRequest(@PathVariable UUID id, @Valid @RequestBody PilotRequestForm f) {
    requests.add(
        new PilotRequests.NewPilotRequest(
            id, f.name(), f.phone(), f.trade(), f.shopSize(), f.note(), f.consentVersion()));
  }

  @GetMapping("/platform/pilot-requests")
  List<PilotRequests.PilotRequestView> listPilotRequests(Identity operator) {
    return requests.list(operator.userId());
  }

  @PutMapping("/platform/pilot-requests/{id}/outcome")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPilotOutcome(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody PilotOutcomeRequest r) {
    requests.recordOutcome(operator.userId(), id, r.outcome(), r.note(), r.version());
  }

  @DeleteMapping("/platform/pilot-requests/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void deletePilotRequest(Identity operator, @PathVariable UUID id) {
    requests.delete(operator.userId(), id);
  }
}
