package vn.omnistock.ordering.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.ordering.internal.SalesQuotes.NewQuote;
import vn.omnistock.ordering.internal.SalesQuotes.NewQuoteLine;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteEntry;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}/quotes")
@RequiredArgsConstructor
class SalesQuoteController {
  private static final long MAX_PRICE = 1_000_000_000L;

  private final SalesQuoteService quotes;

  /** {@code price} trống: theo giá máy. */
  record QuoteItem(
      @NotNull UUID itemId,
      @NotNull @Min(1) @Max(99_999) Integer quantity,
      @Min(0) @Max(MAX_PRICE) @Nullable Long price) {}

  record QuoteRequest(
      @NotBlank @Size(max = 40) String title,
      @Nullable UUID customerId,
      @Size(max = 200) @Nullable String note,
      @NotNull LocalDate validUntil,
      @NotNull @Size(min = 1, max = 100) List<@NotNull @Valid QuoteItem> lines) {
    @AssertTrue(message = "mỗi hàng chỉ ghi một dòng")
    boolean isItemsDistinct() {
      return lines == null
          || lines.stream().filter(Objects::nonNull).map(QuoteItem::itemId).distinct().count()
              == lines.size();
    }
  }

  record QuoteValidityRequest(@NotNull LocalDate validUntil) {}

  @GetMapping
  List<QuoteEntry> listQuotes(CurrentUser user, @PathVariable UUID storeId) {
    return quotes.list(user, storeId);
  }

  @GetMapping("/{id}")
  QuoteView getQuote(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return quotes.quote(user, storeId, id);
  }

  @PutMapping("/{id}")
  QuoteView putQuote(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody QuoteRequest body) {
    var note = body.note();
    return quotes.create(
        user,
        storeId,
        id,
        new NewQuote(
            body.title().strip(),
            body.customerId(),
            note == null || note.isBlank() ? null : note.strip(),
            body.validUntil(),
            body.lines().stream()
                .map(l -> new NewQuoteLine(l.itemId(), l.quantity(), l.price()))
                .toList()));
  }

  @PutMapping("/{id}/valid-until")
  QuoteView putQuoteValidity(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody QuoteValidityRequest body) {
    return quotes.extend(user, storeId, id, body.validUntil());
  }

  @PutMapping("/{id}/closed")
  QuoteView putQuoteClosed(CurrentUser user, @PathVariable UUID storeId, @PathVariable UUID id) {
    return quotes.close(user, storeId, id);
  }
}
