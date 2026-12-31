package vn.omnistock.payment.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MarketItems;
import vn.omnistock.catalog.MarketItems.Listing;
import vn.omnistock.catalog.MarketItems.Match;
import vn.omnistock.catalog.MarketItems.Offer;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.MarketOrders;
import vn.omnistock.ordering.MarketOrders.Known;
import vn.omnistock.ordering.Orders;
import vn.omnistock.payment.SoldBelowChannelPrice;
import vn.omnistock.payment.internal.ChannelImportViews.ExistingOrder;
import vn.omnistock.payment.internal.ChannelImportViews.ImportResult;
import vn.omnistock.payment.internal.ChannelImportViews.ImportState;
import vn.omnistock.payment.internal.ChannelImportViews.Preview;
import vn.omnistock.payment.internal.ChannelImportViews.PreviewListing;
import vn.omnistock.payment.internal.ChannelImportViews.PreviewOrder;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/**
 * Ghi hàng loạt đơn đã bán trên sàn (docs/specs/CHN-7). Mỗi đơn một transaction: đơn hỏng không để
 * lại gì và không kéo đơn khác theo.
 */
@Service
@RequiredArgsConstructor
class ChannelImportService {
  static final int MOST_PIECES = 999;
  private static final Duration LIKELY_COUNTED = Duration.ofDays(7);
  private static final Duration OLDEST = Duration.ofDays(366);
  private static final Duration CLOCKS_DIFFER = Duration.ofDays(1);

  /** Mã đơn trên sàn và lúc khách đặt. */
  record Placed(String code, Instant orderedAt) {}

  /**
   * @param amount tiền cả dòng sau giảm giá của shop, trước phần sàn tài trợ
   * @param itemId cùng {@code pieces}, {@code listPrice}: thứ người nhập đang thấy ở phần xem trước
   */
  record FileLine(
      Listing listing,
      int quantity,
      long amount,
      @Nullable UUID itemId,
      @Nullable Integer pieces,
      @Nullable Long listPrice) {}

  /** {@code statedTotal}: tổng tiền hàng ghi trong file, trống nếu file không có. */
  record FileOrder(
      UUID id,
      String code,
      Instant orderedAt,
      boolean handedOver,
      long voucher,
      @Nullable Long statedTotal,
      List<FileLine> lines) {}

  /** Đọc một lần cho cả lô, để danh sách hàng lớn không bị tải lại ở từng đơn. */
  private record Goods(
      Map<Listing, Match> matches, Map<UUID, Offer> offers, Map<String, Known> known) {}

  private final ChannelImportRepository imports;
  private final PaymentService payments;
  private final MarketOrders market;
  private final Orders orders;
  private final MarketItems items;
  private final StoreDirectory stores;
  private final Settings settings;
  private final AuditLog audit;
  private final ApplicationEventPublisher publisher;
  private final TransactionTemplate transaction;

  /** Không ghi gì. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Preview preview(
      CurrentUser user,
      UUID storeId,
      SalesChannel channel,
      List<Placed> placed,
      List<Listing> listings) {
    requireImporter(user, storeId);
    var goods = goods(storeId, channel, listings, placed.stream().map(Placed::code).toList());
    var counted = Instant.now().minus(LIKELY_COUNTED);
    return new Preview(
        placed.stream()
            .map(p ->
                new PreviewOrder(
                    p.code(),
                    p.orderedAt().isBefore(counted),
                    existing(storeId, goods.known().get(p.code()))))
            .toList(),
        listings.stream()
            .map(l -> {
              var match = Objects.requireNonNull(goods.matches().get(l));
              var offer = match.itemId() == null ? null : goods.offers().get(match.itemId());
              var quote = offer == null ? null : offer.quote();
              return new PreviewListing(
                  match.code(),
                  match.label(),
                  match.itemId(),
                  offer == null ? null : offer.name(),
                  match.pieces(),
                  quote == null ? null : quote.unitPrice(),
                  offer == null ? null : offer.problem(),
                  match.version());
            })
            .toList(),
        settings.at(storeId).count(Setting.ALERT_CHANNEL_PRICE_LOW_PERCENT));
  }

  /** Đơn ở cửa hàng khác thì chỉ nói là đã có, không cho biết đơn nào. */
  private static @Nullable ExistingOrder existing(UUID storeId, @Nullable Known known) {
    if (known == null) {
      return null;
    }
    return known.storeId().equals(storeId)
        ? new ExistingOrder(known.orderId(), known.label(), known.returned())
        : new ExistingOrder(null, null, known.returned());
  }

  /**
   * Ghi một lô. {@code skipped}: số đơn trong file không gửi lên, như nhau ở mọi lô của một lần
   * nhập. Gửi lại thì đơn đã ghi trả về như lần đầu.
   */
  public List<ImportResult> record(
      CurrentUser user,
      UUID storeId,
      UUID importId,
      SalesChannel channel,
      int skipped,
      List<FileOrder> batch) {
    var goods =
        Objects.requireNonNull(
            transaction.execute(_ -> {
              requireImporter(user, storeId);
              payments.lockMyShift(user, storeId);
              var found =
                  goods(
                      storeId,
                      channel,
                      batch.stream()
                          .flatMap(o -> o.lines().stream())
                          .map(FileLine::listing)
                          .toList(),
                      batch.stream().map(FileOrder::code).toList());
              start(user, storeId, importId, channel, skipped);
              return found;
            }));
    return batch.stream().map(o -> record(user, storeId, importId, channel, o, goods)).toList();
  }

  private void start(
      CurrentUser user, UUID storeId, UUID importId, SalesChannel channel, int skipped) {
    var existing = imports.findById(importId);
    if (existing.isPresent()) {
      if (!existing.get().sameAs(storeId, channel, skipped, user.userId())) {
        throw BusinessException.conflict("IMPORT_REUSED", "Lần nhập này đã dùng cho file khác");
      }
      return;
    }
    imports.saveAndFlush(new ChannelImport(importId, storeId, channel, skipped, user.userId()));
    audit.record(
        user.userId(),
        "CHANNEL_IMPORT_STARTED",
        Map.of(
            "importId", importId, "storeId", storeId, "name", channel.title(), "skipped", skipped));
  }

  private ImportResult record(
      CurrentUser user,
      UUID storeId,
      UUID importId,
      SalesChannel channel,
      FileOrder order,
      Goods goods) {
    var known = goods.known().get(order.code());
    if (known != null) {
      if (known.storeId().equals(storeId) && order.handedOver()) {
        transaction.executeWithoutResult(_ -> market.handover(channel, order.code()));
      }
      return done(storeId, order, known);
    }
    try {
      var sale = sale(storeId, importId, channel, order, goods);
      var label = Objects.requireNonNull(transaction.execute(_ -> write(user, sale)));
      return new ImportResult(
          order.id(), order.code(), ImportState.RECORDED, order.id(), label, null, null);
    } catch (BusinessException e) {
      return e.code().equals("CHANNEL_CODE_USED")
          ? afterClash(storeId, channel, order)
          : refused(order, e.code(), Objects.requireNonNull(e.getMessage()));
    } catch (DataIntegrityViolationException | ConcurrencyFailureException e) {
      // Người khác vừa ghi cùng mã ở cửa hàng khác, hoặc hai lần gửi chồng nhau.
      return afterClash(storeId, channel, order);
    }
  }

  @Transactional(readOnly = true)
  public List<MarketOrders.Handover> handovers(CurrentUser user, UUID storeId) {
    requireImporter(user, storeId);
    return market.handovers(storeId, Instant.now());
  }

  @Transactional
  public void markHandedOver(CurrentUser user, UUID storeId, UUID orderId) {
    requireImporter(user, storeId);
    market.handover(storeId, orderId);
    audit.record(
        user.userId(), "CHANNEL_ORDER_HANDED_OVER", Map.of("storeId", storeId, "orderId", orderId));
  }

  private ImportResult afterClash(UUID storeId, SalesChannel channel, FileOrder order) {
    var found =
        Objects.requireNonNull(
            transaction.execute(_ -> market.known(channel, List.of(order.code()))));
    var known = found.get(order.code());
    return known == null
        ? refused(order, "TRY_AGAIN", "Chưa ghi được đơn này, hãy bấm ghi lại")
        : done(storeId, order, known);
  }

  private static ImportResult done(UUID storeId, FileOrder order, Known known) {
    boolean here = known.storeId().equals(storeId);
    return new ImportResult(
        order.id(),
        order.code(),
        here && known.orderId().equals(order.id()) ? ImportState.RECORDED : ImportState.ALREADY,
        here ? known.orderId() : null,
        here ? known.label() : null,
        null,
        null);
  }

  private static ImportResult refused(FileOrder order, String reason, String message) {
    return new ImportResult(
        order.id(), order.code(), ImportState.REFUSED, null, null, reason, message);
  }

  /** Thứ tự khóa: đơn, ca, sổ sàn, rồi nhật ký sau cùng. */
  private String write(CurrentUser user, MarketOrders.Sale sale) {
    long listed = sale.lines().stream().mapToLong(l -> l.quote().unitPrice() * l.quantity()).sum();
    long sold = sale.lines().stream().mapToLong(l -> l.unitPrice() * l.quantity()).sum();
    long total = sold - sale.voucher();
    var label = market.open(user, sale);
    payments.payByChannel(user, sale.storeId(), sale.id(), UUID.randomUUID(), total);
    orders.handOver(user, sale.id());
    audit.record(
        user.userId(),
        "CHANNEL_ORDER_IMPORTED",
        Map.of(
            "orderId",
            sale.id(),
            "storeId",
            sale.storeId(),
            "importId",
            sale.importId(),
            "code",
            sale.code(),
            "total",
            total,
            "discount",
            sale.voucher(),
            "listTotal",
            listed));
    long below =
        sale.voucher()
            + sale.lines().stream()
                .mapToLong(l -> Math.max(0, l.quote().unitPrice() - l.unitPrice()) * l.quantity())
                .sum();
    if (below > 0) {
      publisher.publishEvent(
          new SoldBelowChannelPrice(
              sale.storeId(), sale.importId(), below, lowest(sale, listed, total), user.userId()));
    }
    return label;
  }

  /**
   * Xét từng dòng để một mặt hàng quá rẻ không lẫn trong đơn lớn, và xét cả đơn để voucher không
   * che được.
   */
  private static int lowest(MarketOrders.Sale sale, long listed, long total) {
    return sale.lines().stream()
        .mapToInt(l -> permilleBelow(l.quote().unitPrice(), l.unitPrice()))
        .reduce(permilleBelow(listed, total), Math::max);
  }

  private static int permilleBelow(long listed, long sold) {
    return listed <= 0 || sold >= listed ? 0 : Math.toIntExact((listed - sold) * 1000 / listed);
  }

  private MarketOrders.Sale sale(
      UUID storeId, UUID importId, SalesChannel channel, FileOrder order, Goods goods) {
    var now = Instant.now();
    if (order.orderedAt().isAfter(now.plus(CLOCKS_DIFFER))
        || order.orderedAt().isBefore(now.minus(OLDEST))) {
      throw BusinessException.conflict("BAD_ORDER_DATE", "Ngày đặt trên sàn không đúng");
    }
    var lines = new ArrayList<MarketOrders.Line>();
    long sum = 0;
    for (var line : order.lines()) {
      sum += line.amount();
      var match = Objects.requireNonNull(goods.matches().get(line.listing()));
      lines.addAll(
          priced(line, match, match.itemId() == null ? null : goods.offers().get(match.itemId())));
    }
    if (order.statedTotal() != null && order.statedTotal() != sum) {
      throw BusinessException.conflict(
          "TOTAL_MISMATCH", "Tiền các dòng cộng lại khác tổng tiền hàng ghi trong file");
    }
    if (sum <= order.voucher()) {
      throw BusinessException.conflict("NOTHING_TO_PAY", "Đơn này còn 0 ₫ sau giảm giá");
    }
    return new MarketOrders.Sale(
        storeId,
        order.id(),
        channel,
        order.code(),
        importId,
        order.orderedAt(),
        lines,
        order.voucher(),
        order.handedOver());
  }

  private static List<MarketOrders.Line> priced(FileLine line, Match match, @Nullable Offer offer) {
    if (offer == null) {
      if (line.itemId() != null) {
        throw changed(match);
      }
      throw BusinessException.conflict("NOT_MATCHED", "Chưa ghép hàng: " + match.label());
    }
    var quote = offer.quote();
    if (quote == null) {
      throw BusinessException.conflict(
          "ITEMS_UNAVAILABLE", Objects.requireNonNull(offer.problem()));
    }
    if (!quote.itemId().equals(line.itemId())
        || !Objects.equals(line.pieces(), match.pieces())
        || !Objects.equals(line.listPrice(), quote.unitPrice())) {
      throw changed(match);
    }
    int pieces = line.quantity() * match.pieces();
    if (pieces > MOST_PIECES) {
      throw BusinessException.conflict(
          "TOO_MANY", quote.name() + " nhiều hơn " + MOST_PIECES + " trong một dòng");
    }
    return FilePrice.split(line.amount(), pieces).stream()
        .map(p -> new MarketOrders.Line(quote, p.quantity(), p.unitPrice()))
        .toList();
  }

  private static BusinessException changed(Match match) {
    return BusinessException.conflict(
        "MATCH_CHANGED", "Ghép hàng hoặc giá của " + match.label() + " vừa đổi, hãy tải lại");
  }

  private Goods goods(
      UUID storeId, SalesChannel channel, List<Listing> listings, List<String> codes) {
    var matches = items.match(channel, listings);
    return new Goods(
        matches,
        items.offers(
            storeId,
            channel,
            matches.values().stream()
                .map(Match::itemId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet())),
        market.known(channel, codes));
  }

  private void requireImporter(CurrentUser user, UUID storeId) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.CHANNEL_IMPORT);
    stores.requireAccess(user, storeId);
  }
}
