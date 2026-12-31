package vn.omnistock.ordering.internal;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MenuQuotes;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.BusinessDay;
import vn.omnistock.ordering.Buyers;
import vn.omnistock.ordering.Orders.RoundLine;
import vn.omnistock.ordering.internal.OrderBook.Promise;
import vn.omnistock.ordering.internal.SalesQuotes.NewQuote;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteEntry;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteLineView;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteState;
import vn.omnistock.ordering.internal.SalesQuotes.QuoteView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Báo giá và phần còn phải giao (docs/specs/ORD-9). */
@Service
@RequiredArgsConstructor
class SalesQuoteService {
  static final int LONGEST_DAYS = 90;
  private static final Duration LISTED = Duration.ofDays(180);
  private static final int MAX_LISTED = 300;
  private static final Role[] CASHIERS = {Role.OWNER, Role.MANAGER, Role.CASHIER};

  private final SalesQuoteRepository quotes;
  private final SalesQuoteLineRepository lines;
  private final OrderService orders;
  private final MenuQuotes menu;
  private final Buyers buyers;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final Settings settings;
  private final AuditLog audit;

  @Transactional
  public QuoteView create(CurrentUser user, UUID storeId, UUID id, NewQuote wanted) {
    user.require(CASHIERS);
    user.requireRight(Right.QUOTE);
    stores.requireAccess(user, storeId);
    if (wanted.lines().stream().anyMatch(l -> l.price() != null)) {
      requirePriceSetter(user);
    }
    var content = Sha256.hex(wanted.toString());
    var existing = quotes.findById(id);
    if (existing.isPresent()) {
      var same = existing.get();
      if (!same.storeId().equals(storeId) || !same.content().equals(content)) {
        throw BusinessException.conflict("QUOTE_REUSED", "Mã báo giá này đã dùng cho bản khác");
      }
      return view(same);
    }
    requireValid(wanted.validUntil());
    var customer = wanted.customerId();
    var group = customer == null ? null : buyers.priceGroup(customer).orElse(null);
    var items =
        menu.quote(
            storeId,
            SalesChannel.DIRECT,
            wanted.lines().stream()
                .map(l -> new MenuQuotes.Choice(l.itemId(), List.of(), l.quantity(), null))
                .toList(),
            group,
            null);
    items.stream()
        .filter(i -> !i.goods())
        .findFirst()
        .ifPresent(i -> {
          throw BusinessException.conflict(
              "NEEDS_KITCHEN", i.name() + " phải nấu, không báo giá ở đây được");
        });
    var quote =
        quotes.saveAndFlush(
            new SalesQuote(
                id, storeId, quotes.nextNumber(storeId), wanted, content, user.userId()));
    var saved =
        lines.saveAll(
            IntStream.range(0, items.size())
                .mapToObj(i -> line(id, i, items.get(i), wanted.lines().get(i)))
                .toList());
    var lowered = saved.stream().filter(l -> l.price() < l.listPrice()).toList();
    if (!lowered.isEmpty()) {
      audit.record(
          user.userId(),
          "QUOTE_PRICE_LOWERED",
          Map.of(
              "quoteId",
              id,
              "lines",
              lowered.stream()
                  .map(l ->
                      Map.of(
                          "itemId", l.itemId(),
                          "quantity", l.quantity(),
                          "listPrice", l.listPrice(),
                          "price", l.price()))
                  .toList()));
    }
    return view(quote);
  }

  private static SalesQuoteLine line(
      UUID quoteId, int position, Quote item, SalesQuotes.NewQuoteLine wanted) {
    long price = Objects.requireNonNullElse(wanted.price(), item.unitPrice());
    if (price > item.unitPrice()) {
      throw BusinessException.conflict(
          "QUOTE_ABOVE_LIST", "Giá báo của " + item.name() + " đang cao hơn giá bán");
    }
    return new SalesQuoteLine(quoteId, position, item, wanted.quantity(), price);
  }

  private void requirePriceSetter(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DISCOUNT);
    if (user.role() != Role.OWNER && !settings.ofShop().on(Setting.MANAGER_PRICES)) {
      throw BusinessException.conflict("PRICE_BY_OWNER", "Chỉ chủ đặt được giá bán");
    }
  }

  private static void requireValid(LocalDate until) {
    var today = today();
    if (until.isBefore(today) || until.isAfter(today.plusDays(LONGEST_DAYS))) {
      throw BusinessException.invalid(
          "BAD_VALID_UNTIL", "Hạn giữ giá phải từ hôm nay tới " + LONGEST_DAYS + " ngày sau");
    }
  }

  @Transactional
  public QuoteView extend(CurrentUser user, UUID storeId, UUID id, LocalDate until) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.QUOTE);
    stores.requireAccess(user, storeId);
    var quote = lock(storeId, id);
    var before = quote.validUntil();
    if (!before.equals(until)) {
      requireOpen(quote);
      requireValid(until);
      quote.extend(until);
      audit.record(
          user.userId(),
          "QUOTE_EXTENDED",
          Map.of("quoteId", id, "from", before.toString(), "to", until.toString()));
    }
    return view(quote);
  }

  @Transactional
  public QuoteView close(CurrentUser user, UUID storeId, UUID id) {
    user.require(CASHIERS);
    user.requireRight(Right.QUOTE);
    stores.requireAccess(user, storeId);
    var quote = lock(storeId, id);
    if (!quote.closed()) {
      quote.close(user.userId());
      audit.record(user.userId(), "QUOTE_CLOSED", Map.of("quoteId", id));
    }
    return view(quote);
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public QuoteView quote(CurrentUser user, UUID storeId, UUID id) {
    user.require(CASHIERS);
    user.requireRight(Right.QUOTE);
    stores.requireAccess(user, storeId);
    return view(quotes.findByIdAndStoreId(id, storeId).orElseThrow(BusinessException::notFound));
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<QuoteEntry> list(CurrentUser user, UUID storeId) {
    user.require(CASHIERS);
    user.requireRight(Right.QUOTE);
    stores.requireAccess(user, storeId);
    var found = quotes.findListed(storeId, Instant.now().minus(LISTED), Limit.of(MAX_LISTED));
    var ids = found.stream().map(SalesQuote::id).toList();
    var byQuote =
        lines.findAllByQuoteIdInOrderByPosition(ids).stream()
            .collect(Collectors.groupingBy(SalesQuoteLine::quoteId));
    var delivered = delivered(ids);
    var names = names(found);
    return found.stream()
        .map(q -> {
          var own = new Progress(byQuote.getOrDefault(q.id(), List.of()), delivered);
          return new QuoteEntry(
              q.id(),
              q.number(),
              q.title(),
              q.customerId() == null ? null : names.get(q.customerId()),
              q.validUntil(),
              own.state(q),
              q.createdAt(),
              own.total(),
              own.deliveredAmount());
        })
        .toList();
  }

  /** Giá đã hứa theo món, và tên để đặt cho đơn. */
  record Trip(String title, Map<UUID, Promise> promises) {}

  String title(UUID id) {
    return quotes.findById(id).map(SalesQuote::title).orElseThrow(BusinessException::notFound);
  }

  /** Kiểm một chuyến và giữ khóa báo giá tới lúc commit, để không giao quá số đã báo. */
  @Transactional(propagation = Propagation.MANDATORY)
  public Trip deliver(UUID storeId, UUID id, TakeawayService.NewOrder wanted) {
    var quote = lock(storeId, id);
    requireOpen(quote);
    if (wanted.source().channel() != SalesChannel.DIRECT) {
      throw BusinessException.invalid("QUOTE_CHANNEL", "Báo giá chỉ bán tại cửa hàng");
    }
    if (quote.customerId() != null && !quote.customerId().equals(wanted.buyer())) {
      throw BusinessException.conflict("QUOTE_BUYER", "Báo giá này lập cho khách khác");
    }
    var progress =
        new Progress(lines.findAllByQuoteIdInOrderByPosition(List.of(id)), delivered(List.of(id)));
    if (progress.state(quote) == QuoteState.EXPIRED) {
      throw BusinessException.conflict("QUOTE_EXPIRED", "Báo giá đã hết hạn giữ giá");
    }
    var taking =
        wanted.lines().stream()
            .collect(
                Collectors.groupingBy(
                    RoundLine::itemId, Collectors.summingLong(RoundLine::quantity)));
    for (var line : progress.lines()) {
      long left = progress.left(line);
      if (taking.getOrDefault(line.itemId(), 0L) > left) {
        throw BusinessException.conflict(
            "QUOTE_EXCEEDED", line.name() + " chỉ còn " + left + " chưa giao trong báo giá");
      }
    }
    if (progress.lines().stream().noneMatch(l -> taking.containsKey(l.itemId()))) {
      throw BusinessException.conflict("QUOTE_UNUSED", "Đơn không có hàng nào của báo giá");
    }
    return new Trip(
        quote.title(),
        progress.lines().stream()
            .collect(
                Collectors.toMap(
                    SalesQuoteLine::itemId, l -> new Promise(l.price(), l.id(), null))));
  }

  private record Progress(List<SalesQuoteLine> lines, Map<UUID, Long> delivered) {
    long given(SalesQuoteLine line) {
      return delivered.getOrDefault(line.id(), 0L);
    }

    long left(SalesQuoteLine line) {
      return line.quantity() - given(line);
    }

    long total() {
      return lines.stream().mapToLong(SalesQuoteLine::amount).sum();
    }

    long deliveredAmount() {
      return lines.stream().mapToLong(l -> l.price() * given(l)).sum();
    }

    QuoteState state(SalesQuote quote) {
      if (lines.stream().allMatch(l -> left(l) == 0)) {
        return QuoteState.DONE;
      }
      if (quote.closed()) {
        return QuoteState.CLOSED;
      }
      if (lines.stream().anyMatch(l -> given(l) > 0)) {
        return QuoteState.PARTLY;
      }
      return today().isAfter(quote.validUntil()) ? QuoteState.EXPIRED : QuoteState.WAITING;
    }
  }

  private static LocalDate today() {
    return BusinessDay.of(Instant.now());
  }

  private static void requireOpen(SalesQuote quote) {
    if (quote.closed()) {
      throw BusinessException.conflict("QUOTE_CLOSED", "Báo giá này đã kết thúc");
    }
  }

  private SalesQuote lock(UUID storeId, UUID id) {
    return quotes.lock(id, storeId).orElseThrow(BusinessException::notFound);
  }

  private Map<UUID, Long> delivered(Collection<UUID> ids) {
    return lines.delivered(ids).stream()
        .collect(
            Collectors.toMap(
                SalesQuoteLineRepository.Delivered::lineId,
                SalesQuoteLineRepository.Delivered::quantity));
  }

  private Map<UUID, String> names(List<SalesQuote> found) {
    var ids =
        found.stream().map(SalesQuote::customerId).filter(Objects::nonNull).distinct().toList();
    return ids.isEmpty() ? Map.of() : buyers.names(ids);
  }

  private QuoteView view(SalesQuote quote) {
    var ids = List.of(quote.id());
    var progress = new Progress(lines.findAllByQuoteIdInOrderByPosition(ids), delivered(ids));
    @Nullable UUID customer = quote.customerId();
    var name = customer == null ? null : names(List.of(quote)).get(customer);
    return new QuoteView(
        quote.id(),
        quote.number(),
        quote.title(),
        customer,
        name,
        name == null || customer == null ? null : buyers.priceGroup(customer).orElse(null),
        quote.note(),
        quote.validUntil(),
        progress.state(quote),
        staff.displayNames(List.of(quote.createdBy())).getOrDefault(quote.createdBy(), ""),
        quote.createdAt(),
        progress.total(),
        progress.deliveredAmount(),
        progress.lines().stream()
            .map(l ->
                new QuoteLineView(
                    l.itemId(),
                    l.name(),
                    l.quantity(),
                    progress.given(l),
                    l.listPrice(),
                    l.price()))
            .toList(),
        orders.ofQuote(quote.id()));
  }
}
