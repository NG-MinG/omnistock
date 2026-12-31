package vn.omnistock.dining.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.dining.internal.GuestTable.RequestedItem;
import vn.omnistock.dining.internal.TableCall.CallKind;

/** Việc khách đang chờ nhân viên. {@code sessionId} null: bàn chưa mở, xác nhận sẽ mở bàn. */
record GuestRequests(List<WaitingRound> rounds, List<WaitingCall> calls) {
  record WaitingRound(
      UUID id,
      String tableName,
      @Nullable UUID sessionId,
      long total,
      Instant createdAt,
      List<RequestedItem> lines) {}

  record WaitingCall(UUID id, String tableName, UUID sessionId, CallKind kind, Instant createdAt) {}
}
