package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class CommissionController {
  record CommissionRateRequest(@NotNull @Min(0) @Max(50) Integer percent) {}

  record PartnerPayoutRequest(
      @NotNull @Min(1) Long amount, @NotBlank @Size(max = 200) String reference) {}

  private final CommissionService commissions;

  @GetMapping("/partner/commissions")
  CommissionService.PartnerCommissions getMyCommissions(CurrentUser user) {
    return commissions.mine(user);
  }

  @GetMapping("/platform/partners/{id}/commissions")
  CommissionService.PartnerCommissions getPartnerCommissions(
      Identity operator, @PathVariable UUID id) {
    return commissions.of(id);
  }

  @PutMapping("/platform/partners/{id}/commission-rate")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCommissionRate(
      Identity operator, @PathVariable UUID id, @Valid @RequestBody CommissionRateRequest r) {
    commissions.changeRate(operator.userId(), id, r.percent());
  }

  @PutMapping("/platform/partners/{id}/payouts/{payoutId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPartnerPayout(
      Identity operator,
      @PathVariable UUID id,
      @PathVariable UUID payoutId,
      @Valid @RequestBody PartnerPayoutRequest r) {
    commissions.recordPayout(operator.userId(), id, payoutId, r.amount(), r.reference().strip());
  }
}
