package vn.omnistock.stock.internal;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.stock.internal.StockBatch.Content;
import vn.omnistock.stock.internal.StockBatchRepository.Remaining;
import vn.omnistock.stock.internal.StockDocument.Counted;
import vn.omnistock.stock.internal.StockViews.StockBatchView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;

/** Hạn dùng của từng đợt hàng. Quy tắc và quyền: docs/specs/INV-4. */
@Service
@RequiredArgsConstructor
class StockBatchService {
  private static final Limit SHOWN = Limit.of(500);

  private final StockBatchRepository batches;
  private final StockItemRepository items;
  private final StockLedger ledger;
  private final StoreDirectory stores;
  private final AuditLog audit;

  /** Đợt gần hết hạn đứng trước. */
  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public List<StockBatchView> list(CurrentUser user, UUID storeId) {
    user.require(StockService.STOCK_KEEPERS);
    stores.requireAccess(user, storeId);
    var left = batches.remaining(storeId, SHOWN);
    var itemById =
        items.findAllById(left.stream().map(Remaining::stockItemId).distinct().toList()).stream()
            .collect(Collectors.toMap(StockItem::id, Function.identity()));
    boolean seesNumbers = StockService.seesNumbers(user);
    return left.stream()
        .map(b -> {
          var item = Objects.requireNonNull(itemById.get(b.stockItemId()));
          return new StockBatchView(
              b.id(),
              item.id(),
              item.name(),
              item.unit(),
              item.photoId(),
              b.expiresOn(),
              b.lot(),
              seesNumbers ? b.quantity() : null);
        })
        .toList();
  }

  @Transactional
  public void note(CurrentUser user, UUID storeId, UUID id, Content content) {
    user.require(Role.OWNER, Role.MANAGER, Role.WAREHOUSE);
    user.requireRight(Right.STOCK_IN);
    stores.requireAccess(user, storeId);
    var noted = batches.findById(id);
    if (noted.isPresent()) {
      if (noted.get().sameAs(storeId, user.userId(), content)) {
        return;
      }
      throw BusinessException.conflict("DOCUMENT_REUSED", "Hạn này đã ghi với nội dung khác");
    }
    if (!items.existsById(content.stockItemId())) {
      throw BusinessException.notFound();
    }
    long onHand =
        settle(storeId, List.of(content.stockItemId())).getOrDefault(content.stockItemId(), 0L);
    if (onHand <= 0) {
      throw BusinessException.conflict(
          "OUT_OF_STOCK", "Sổ đang ghi hết hàng này. Hãy nhập kho hoặc kiểm kê trước");
    }
    makeRoom(storeId, content, onHand);
    batches.saveAndFlush(new StockBatch(id, storeId, content, null, user.userId()));
    audit.record(
        user.userId(),
        "STOCK_BATCH_NOTED",
        Map.of("id", id, "storeId", storeId, "content", content));
  }

  /**
   * Khóa tồn rồi chốt số còn của các đợt. Phải gọi trước mỗi lần hàng vào kho: phần đã ra trước lúc
   * đó thuộc về các đợt cũ, không được tính vào đợt sắp tới.
   *
   * @return tồn hiện tại
   */
  @Transactional(propagation = Propagation.MANDATORY)
  public Map<UUID, Long> settle(UUID storeId, List<UUID> stockItemIds) {
    var onHand = ledger.lock(storeId, stockItemIds);
    var free = new HashMap<>(onHand);
    for (var batch : batches.open(storeId, stockItemIds)) {
      long left =
          Math.min(batch.remaining(), Math.max(0, free.getOrDefault(batch.stockItemId(), 0L)));
      free.merge(batch.stockItemId(), -left, Long::sum);
      batch.settle(left);
    }
    return onHand;
  }

  /** Gọi ngay trước khi phiếu có hiệu lực. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void prepare(StockDocument document) {
    boolean expired = document.reason() == IssueReason.EXPIRED;
    if (document.kind() != StockDocument.Kind.RECEIPT && !expired) {
      return;
    }
    settle(document.storeId(), document.stockItemIds());
    if (expired) {
      // Đã nói rõ là hàng hết hạn thì không trừ vào phần không ghi hạn trước.
      document.lines().forEach(l -> take(document.storeId(), l.stockItemId(), l.quantity()));
    }
  }

  /** Người vừa nhìn thấy đợt này trên kệ, nên phần dôi so với tồn bớt ở đợt gần hết hạn khác. */
  private void makeRoom(UUID storeId, Content content, long onHand) {
    long others =
        batches.open(storeId, List.of(content.stockItemId())).stream()
            .mapToLong(StockBatch::remaining)
            .sum();
    take(storeId, content.stockItemId(), Math.max(0, content.quantity() + others - onHand));
  }

  private void take(UUID storeId, UUID stockItemId, long quantity) {
    long left = quantity;
    for (var batch : batches.open(storeId, List.of(stockItemId)).reversed()) {
      long less = Math.min(left, batch.remaining());
      batch.settle(batch.remaining() - less);
      left -= less;
    }
  }

  /**
   * Hàng của đợt bị bỏ vẫn còn trong kho: tính cho đợt gần hết hạn trước, để không sót lời nhắc.
   */
  private void handBack(UUID storeId, UUID stockItemId, long freed) {
    long left = freed;
    for (var batch : batches.open(storeId, List.of(stockItemId)).reversed()) {
      long more = Math.min(left, batch.quantity() - batch.remaining());
      batch.settle(batch.remaining() + more);
      left -= more;
    }
  }

  /** Ghi hạn của hàng vừa vào kho theo phiếu. Phiếu ghi nhật ký, và chặn việc gửi hai lần. */
  @Transactional(propagation = Propagation.MANDATORY)
  public void arrive(UUID storeId, UUID sourceId, List<Counted> lines, UUID by) {
    batches.saveAll(
        lines.stream()
            .filter(l -> l.quantity() > 0)
            .flatMap(l ->
                l
                    .expiry()
                    .map(on -> new Content(l.stockItemId(), l.quantity(), on, l.lot()))
                    .map(c -> new StockBatch(UUID.randomUUID(), storeId, c, sourceId, by))
                    .stream())
            .toList());
  }

  @Transactional
  public void remove(CurrentUser user, UUID storeId, UUID id) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.STOCK_OUT);
    stores.requireAccess(user, storeId);
    // Tồn khóa trước đợt, cùng thứ tự với lúc hàng vào kho.
    var item = batches.itemOf(id, storeId).orElseThrow(BusinessException::notFound);
    settle(storeId, List.of(item));
    var batch = batches.findById(id).orElseThrow(BusinessException::notFound);
    if (batch.removedAt() != null) {
      return;
    }
    batch.remove(user.userId());
    handBack(storeId, item, batch.remaining());
    audit.record(
        user.userId(),
        "STOCK_BATCH_REMOVED",
        Map.of("id", id, "storeId", storeId, "content", batch.content()));
  }
}
