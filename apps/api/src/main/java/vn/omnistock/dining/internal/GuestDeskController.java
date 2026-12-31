package vn.omnistock.dining.internal;

import jakarta.validation.Valid;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.dining.internal.GuestDeskService.TableCode;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class GuestDeskController {
  private final GuestDeskService service;

  record GuestDecisionRequest(@NotNull Boolean approve) {}

  /** {@code replaces}: mã đang thấy trên màn hình; bàn chưa có mã thì bỏ trống. */
  record ReplaceCodeRequest(@Size(max = 100) @Nullable String replaces) {}

  @GetMapping("/guest-requests")
  GuestRequests getGuestRequests(CurrentUser user, @PathVariable UUID storeId) {
    return service.waiting(user, storeId);
  }

  @PutMapping("/guest-rounds/{id}/decision")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putGuestDecision(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody GuestDecisionRequest body) {
    service.decide(user, storeId, id, body.approve());
  }

  @PutMapping("/table-calls/{id}/done")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void putCallDone(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    service.finishCall(user, storeId, id);
  }

  @GetMapping("/table-codes")
  List<TableCode> listTableCodes(CurrentUser user, @PathVariable UUID storeId) {
    return service.codes(user, storeId);
  }

  @PutMapping("/tables/{id}/qr-code")
  TableCode putTableCode(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody ReplaceCodeRequest body) {
    return service.replaceCode(user, storeId, id, body.replaces());
  }
}
