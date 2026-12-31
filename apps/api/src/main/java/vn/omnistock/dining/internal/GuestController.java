package vn.omnistock.dining.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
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
import vn.omnistock.catalog.GuestMenu;
import vn.omnistock.dining.BillProblem;
import vn.omnistock.dining.internal.BillReport.Claim;
import vn.omnistock.dining.internal.TableCall.CallKind;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.tenancy.Guest;

/** Đường công khai: ai cũng gọi được, chỉ thấy bàn của mã trong header {@code X-Table-Code}. */
@RestController
@RequestMapping("/api/v1/public")
@RequiredArgsConstructor
class GuestController {
  private final GuestService service;

  record GuestRoundItem(
      @NotNull UUID itemId,
      @NotNull @Size(max = 50) List<@NotNull UUID> optionIds,
      @NotNull @Min(1) @Max(99) Integer quantity,
      @Size(max = 200) @Nullable String note) {
    RoundLine toLine() {
      return new RoundLine(
          itemId, optionIds, quantity, note == null || note.isBlank() ? null : note.strip());
    }
  }

  /** {@code total}: số tiền khách đang thấy, để không tính giá khác khi giá vừa đổi. */
  record GuestRoundRequest(
      @NotNull @Size(min = 1, max = 50) List<@NotNull @Valid GuestRoundItem> lines,
      @Min(0) @Max(1_000_000_000_000L) @Nullable Long total) {}

  @GetMapping("/table")
  GuestTable getGuestTable(Guest guest) {
    return service.table(guest);
  }

  @GetMapping("/menu")
  GuestMenu getGuestMenu(Guest guest) {
    return service.menu(guest);
  }

  @PutMapping("/rounds/{id}")
  GuestTable putGuestRound(
      Guest guest, @PathVariable UUID id, @Valid @RequestBody GuestRoundRequest body) {
    return service.placeRound(
        guest, id, body.lines().stream().map(GuestRoundItem::toLine).toList(), body.total());
  }

  record BillReportRequest(
      @NotNull BillProblem problem,
      @Min(0) @Max(1_000_000_000) @Nullable Long asked,
      @Size(max = 300) @Nullable String message) {
    @AssertTrue(message = "Ghi giúp quán chuyện gì sai")
    boolean isMessagePresent() {
      return problem != BillProblem.OTHER || (message != null && !message.isBlank());
    }

    Claim claim() {
      return new Claim(
          problem, asked, message == null || message.isBlank() ? null : message.strip());
    }
  }

  @PutMapping("/bill-reports/{id}")
  GuestTable putBillReport(
      Guest guest, @PathVariable UUID id, @Valid @RequestBody BillReportRequest body) {
    return service.reportBill(guest, id, body.claim());
  }

  @PutMapping("/calls/{kind}")
  GuestTable putGuestCall(Guest guest, @PathVariable CallKind kind) {
    return service.call(guest, kind);
  }
}
