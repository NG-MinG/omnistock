package vn.omnistock.stock.internal;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.catalog.MarketItems;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.StockHolds;
import vn.omnistock.stock.StockHolds.ChannelReservation;
import vn.omnistock.stock.StockHolds.Wanted;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Tồn dành riêng cho Flash Sale và file xuất tồn thủ công theo CHN-10/12. */
@Service
@RequiredArgsConstructor
class ChannelStockService {
  static final int DEFAULT_BUFFER = 1;
  private static final int MAX_BUFFER = 999;
  private static final int MAX_LINES = 500;
  private final MarketItems marketItems;
  private final StockHolds holds;
  private final ChannelStockBufferRepository buffers;
  private final StoreDirectory stores;
  private final AuditLog audit;

  record Row(
      String code,
      String label,
      UUID itemId,
      String itemName,
      int pieces,
      long sellableItems,
      int reservedItems,
      int buffer,
      int exportQuantity) {}

  record Snapshot(
      SalesChannel channel,
      int buffer,
      @Nullable Integer bufferVersion,
      List<Row> rows,
      List<ChannelReservation> reservations) {}

  record ReservationLine(UUID itemId, int quantity) {}

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public Snapshot read(CurrentUser user, UUID storeId, SalesChannel channel) {
    require(user, storeId, channel);
    var mappings = marketItems.mappings(channel);
    var ids = mappings.stream().map(MarketItems.Mapped::itemId).distinct().toList();
    var available = holds.sellableForChannel(storeId, channel, ids);
    var offers = marketItems.offers(storeId, channel, Set.copyOf(ids));
    var reserved =
        holds.channelReservations(storeId).stream()
            .filter(r -> r.channel() == channel)
            .collect(
                Collectors.toMap(
                    ChannelReservation::itemId, ChannelReservation::quantity, Math::addExact));
    int buffer =
        buffers
            .findById(new ChannelStockBuffer.Key(storeId, channel))
            .map(ChannelStockBuffer::quantity)
            .orElse(DEFAULT_BUFFER);
    var bufferVersion =
        buffers
            .findById(new ChannelStockBuffer.Key(storeId, channel))
            .map(ChannelStockBuffer::version)
            .orElse(null);
    var rows =
        mappings.stream()
            .filter(MarketItems.Mapped::active)
            .filter(m -> {
              var offer = offers.get(m.itemId());
              return offer != null && offer.quote() != null && offer.problem() == null;
            })
            .sorted(
                Comparator.comparing(MarketItems.Mapped::itemName)
                    .thenComparing(MarketItems.Mapped::code))
            .map(m -> {
              long sellable = available.getOrDefault(m.itemId(), 0L);
              int quantity =
                  Math.toIntExact(Math.min(999_999L, Math.max(0, sellable / m.pieces()) - buffer));
              return new Row(
                  m.code(),
                  m.label(),
                  m.itemId(),
                  m.itemName(),
                  m.pieces(),
                  sellable,
                  reserved.getOrDefault(m.itemId(), 0),
                  buffer,
                  quantity);
            })
            .toList();
    return new Snapshot(channel, buffer, bufferVersion, rows, holds.channelReservations(storeId));
  }

  @Transactional
  public Snapshot buffer(
      CurrentUser user,
      UUID storeId,
      SalesChannel channel,
      int quantity,
      @Nullable Integer version) {
    require(user, storeId, channel);
    if (quantity < 0 || quantity > MAX_BUFFER) {
      throw BusinessException.invalid("BAD_BUFFER", "Vùng đệm phải từ 0 đến 999");
    }
    var key = new ChannelStockBuffer.Key(storeId, channel);
    var row = buffers.findById(key).orElse(null);
    int previous = row == null ? DEFAULT_BUFFER : row.quantity();
    if (previous == quantity) {
      return read(user, storeId, channel);
    }
    if (row == null) {
      if (version != null) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa đổi vùng đệm, hãy tải lại");
      }
      row = new ChannelStockBuffer(key, quantity);
    } else {
      if (!Objects.equals(row.version(), version)) {
        throw BusinessException.conflict(
            "EDIT_CONFLICT", "Người khác vừa đổi vùng đệm, hãy tải lại");
      }
      row.change(quantity);
    }
    buffers.saveAndFlush(row);
    audit.record(
        user.userId(),
        "CHANNEL_STOCK_BUFFER_CHANGED",
        Map.of("storeId", storeId, "channel", channel, "from", previous, "to", quantity));
    return read(user, storeId, channel);
  }

  @Transactional
  public Snapshot reserve(
      CurrentUser user,
      UUID storeId,
      SalesChannel channel,
      UUID id,
      Instant until,
      List<ReservationLine> lines) {
    require(user, storeId, channel);
    if (!until.isAfter(Instant.now()) || lines.size() > MAX_LINES) {
      throw BusinessException.invalid(
          "BAD_RESERVATION", "Chọn thời hạn sắp tới và tối đa 500 mã hàng");
    }
    var mappings = marketItems.mappings(channel);
    var mappedIds = mappings.stream().map(MarketItems.Mapped::itemId).collect(Collectors.toSet());
    var ids = lines.stream().map(ReservationLine::itemId).collect(Collectors.toList());
    if (ids.stream().distinct().count() != ids.size() || !mappedIds.containsAll(ids)) {
      throw BusinessException.invalid(
          "BAD_RESERVATION", "Mỗi mã hàng phải ghép trên kênh đã chọn và chỉ xuất hiện một lần");
    }
    var existing =
        holds.channelReservations(storeId).stream().filter(r -> r.id().equals(id)).toList();
    if (!existing.isEmpty()) {
      var current =
          existing.stream()
              .collect(Collectors.toMap(ChannelReservation::itemId, ChannelReservation::quantity));
      var asked =
          lines.stream()
              .collect(Collectors.toMap(ReservationLine::itemId, ReservationLine::quantity));
      if (existing.stream().allMatch(r -> r.channel() == channel) && current.equals(asked)) {
        return read(user, storeId, channel);
      }
      throw BusinessException.conflict(
          "RESERVATION_REUSED", "Đợt giữ tồn này đã được dùng cho dữ liệu khác");
    }
    if (holds.channelReservationExists(storeId, id)) {
      throw BusinessException.conflict(
          "RESERVATION_REUSED", "Mã đợt giữ tồn đã được dùng trước đây");
    }
    var sellable = holds.sellable(storeId, ids);
    if (ids.stream().anyMatch(item -> !sellable.containsKey(item))) {
      throw BusinessException.conflict(
          "ITEMS_UNAVAILABLE", "Ghép SKU với hàng có định lượng tồn trước khi giữ");
    }
    var wanted = lines.stream().map(l -> new Wanted(l.itemId(), l.quantity())).toList();
    var lacking = holds.holdForChannel(storeId, id, channel, until, wanted);
    if (!lacking.isEmpty()) {
      throw BusinessException.conflict(
          "STOCK_TOO_LOW", "Tồn bán được không đủ cho lượng giữ đã chọn");
    }
    audit.record(
        user.userId(),
        "CHANNEL_STOCK_RESERVED",
        Map.of("storeId", storeId, "channel", channel, "reservationId", id, "items", lines.size()));
    return read(user, storeId, channel);
  }

  @Transactional
  public Snapshot release(CurrentUser user, UUID storeId, SalesChannel channel, UUID id) {
    require(user, storeId, channel);
    var found = holds.channelReservations(storeId).stream().filter(r -> r.id().equals(id)).toList();
    if (found.isEmpty()) {
      throw BusinessException.notFound();
    }
    if (found.stream().anyMatch(r -> r.channel() != channel)) {
      throw BusinessException.notFound();
    }
    holds.releaseChannelReservation(storeId, id);
    audit.record(
        user.userId(),
        "CHANNEL_STOCK_RESERVATION_RELEASED",
        Map.of("storeId", storeId, "channel", channel, "reservationId", id));
    return read(user, storeId, channel);
  }

  private void require(CurrentUser user, UUID storeId, SalesChannel channel) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.CHANNEL_IMPORT);
    stores.requireAccess(user, storeId);
    if (channel != SalesChannel.SHOPEE && channel != SalesChannel.TIKTOK_SHOP) {
      throw BusinessException.invalid("NOT_MARKETPLACE", "Chỉ hỗ trợ Shopee và TikTok Shop");
    }
  }
}
