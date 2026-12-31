package vn.omnistock.risk.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class RiskController {
  private final RiskAlertService alerts;

  record ConclusionRequest(
      @NotNull RiskAlert.Outcome outcome, @Size(max = 500) @Nullable String note) {}

  record TipRequest(@NotBlank @Size(max = 1000) String message, @NotNull Boolean named) {}

  @GetMapping("/risk-alerts")
  List<RiskAlertView> listRiskAlerts(CurrentUser user, @PathVariable UUID storeId) {
    return alerts.list(user, storeId);
  }

  @GetMapping("/risk-alerts/concluded")
  List<RiskAlertView> listConcludedAlerts(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam @Nullable UUID before,
      @RequestParam(defaultValue = "100") @Min(1) @Max(201) int size) {
    return alerts.concluded(user, storeId, before, size);
  }

  @PutMapping("/risk-alerts/{id}/conclusion")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putRiskConclusion(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ConclusionRequest body) {
    var note = body.note() == null || body.note().isBlank() ? null : body.note().strip();
    alerts.conclude(user, storeId, id, body.outcome(), note);
  }

  @PutMapping("/tips/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putTip(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody TipRequest body) {
    alerts.tip(user, storeId, id, body.message().strip(), body.named());
  }
}
