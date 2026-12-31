package vn.omnistock.dining.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.dining.internal.TableSession.SessionView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class DiningController {
  private final DiningService service;
  private final ClockService clocks;

  record AtTableRequest(@NotNull UUID tableId) {}

  /** Trống là xóa số đã ghi. {@code reason}: bắt buộc khi bớt khách ở bàn có vé buffet. */
  record GuestCountRequest(
      @Nullable @Min(1) @Max(200) Integer guests, @Nullable @Size(max = 200) String reason) {}

  /** {@code ticketsShortReason}: vì sao số vé buffet ít hơn số khách. */
  record CloseRequest(@Nullable @Size(max = 200) String ticketsShortReason) {}

  /**
   * @param sessionId phiên đang thấy ở bàn muốn gộp; trống nếu thấy bàn trống
   * @param oneBill dồn món của bàn đó về bill chính
   */
  record JoinTableRequest(@Nullable UUID sessionId, @NotNull Boolean oneBill) {}

  /** {@code orderId}: bill bàn này mang theo; trống thì bàn thành trống. */
  record SeparateTableRequest(@Nullable UUID orderId) {}

  record CorrectClockRequest(@NotNull Instant endedAt, @NotBlank @Size(max = 200) String reason) {}

  @GetMapping("/tables")
  List<TableView> listTables(CurrentUser user, @PathVariable UUID storeId) {
    return service.tables(user, storeId);
  }

  @PutMapping("/tables/{id}")
  TableView putTable(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody TableView body) {
    return service.saveTable(user, storeId, id, body);
  }

  @GetMapping("/floor")
  List<FloorTable> getFloor(CurrentUser user, @PathVariable UUID storeId) {
    return service.floor(user, storeId);
  }

  @GetMapping("/sessions/{id}")
  SessionView getSession(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return service.session(user, storeId, id);
  }

  @PutMapping("/sessions/{id}")
  SessionView putSession(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody AtTableRequest body) {
    return service.openSession(user, storeId, id, body.tableId());
  }

  @PutMapping("/sessions/{id}/guests")
  SessionView putSessionGuests(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody GuestCountRequest body) {
    return service.countGuests(user, storeId, id, body.guests(), clean(body.reason()));
  }

  @PutMapping("/sessions/{id}/table")
  SessionView putSessionTable(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody AtTableRequest body) {
    return service.moveSession(user, storeId, id, body.tableId());
  }

  @PutMapping("/sessions/{id}/tables/{tableId}")
  SessionView putJoinedTable(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID tableId,
      @Valid @RequestBody JoinTableRequest body) {
    return service.joinTable(user, storeId, id, tableId, body.sessionId(), body.oneBill());
  }

  @PutMapping("/sessions/{id}/separated")
  SessionView putSessionSeparated(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody SeparateTableRequest body) {
    return service.separateTable(user, storeId, id, body.orderId());
  }

  @PutMapping("/sessions/{id}/bills/{orderId}/closed")
  SessionView putBillClosed(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID orderId,
      @Valid @RequestBody(required = false) @Nullable CloseRequest body) {
    return service.closeBill(user, storeId, id, orderId, reasonOf(body));
  }

  @PutMapping("/sessions/{id}/clocks/{clockId}/stopped")
  SessionView putClockStopped(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID clockId) {
    return clocks.stop(user, storeId, id, clockId);
  }

  @PutMapping("/sessions/{id}/clocks/{clockId}/resumed")
  SessionView putClockResumed(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID clockId) {
    return clocks.resume(user, storeId, id, clockId);
  }

  @PutMapping("/sessions/{id}/clocks/{clockId}/ended")
  SessionView putClockEnded(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @PathVariable UUID clockId,
      @Valid @RequestBody CorrectClockRequest body) {
    return clocks.correct(user, storeId, id, clockId, body.endedAt(), body.reason().strip());
  }

  @PutMapping("/sessions/{id}/closed")
  SessionView putSessionClosed(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody(required = false) @Nullable CloseRequest body) {
    return service.closeSession(user, storeId, id, reasonOf(body));
  }

  private static @Nullable String reasonOf(@Nullable CloseRequest body) {
    return body == null ? null : clean(body.ticketsShortReason());
  }

  private static @Nullable String clean(@Nullable String text) {
    return text == null || text.isBlank() ? null : text.strip();
  }
}
