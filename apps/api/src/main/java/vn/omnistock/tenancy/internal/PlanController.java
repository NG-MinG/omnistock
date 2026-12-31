package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
class PlanController {
  record PlanTermRequest(
      @NotBlank @Size(max = 100) String planName,
      @NotNull LocalDate endsOn,
      @Nullable @Min(1) @Max(10_000) Integer maxStores,
      @Nullable @Min(1) @Max(10_000) Integer maxStaff,
      @NotNull @Min(0) @Max(10_000_000_000L) Long paidAmount,
      @Nullable @Size(max = 500) String note) {}

  record VoidRequest(@NotBlank @Size(max = 500) String reason) {}

  private final PlanService plans;

  @GetMapping("/plan")
  PlanService.MyPlan getPlan(CurrentUser user) {
    return plans.mine(user);
  }

  @GetMapping("/platform/tenants/{id}/plan-terms")
  List<PlanService.PlanTermView> listPlanTerms(Identity operator, @PathVariable UUID id) {
    return plans.list(id);
  }

  @PutMapping("/platform/tenants/{id}/plan-terms/{termId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putPlanTerm(
      Identity operator,
      @PathVariable UUID id,
      @PathVariable UUID termId,
      @Valid @RequestBody PlanTermRequest r) {
    var note = r.note() == null || r.note().isBlank() ? null : r.note().strip();
    plans.record(
        operator.userId(),
        id,
        termId,
        new PlanTerm.Details(
            r.planName().strip(), r.endsOn(), r.maxStores(), r.maxStaff(), r.paidAmount(), note));
  }

  @PutMapping("/platform/tenants/{id}/plan-terms/{termId}/voided")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void voidPlanTerm(
      Identity operator,
      @PathVariable UUID id,
      @PathVariable UUID termId,
      @Valid @RequestBody VoidRequest r) {
    plans.voidTerm(operator.userId(), id, termId, r.reason().strip());
  }
}
