package vn.omnistock.payment.internal;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.payment.internal.DepositEntry.DepositStep;

final class DepositViews {
  private DepositViews() {}

  /**
   * @param left còn dùng được: đã trừ các khoản đang xin trả
   * @param waiting đang chờ duyệt trả lại khách
   */
  record DepositView(
      UUID id,
      String guestName,
      @Nullable String phone,
      @Nullable String note,
      @Nullable UUID bookingId,
      long amount,
      long left,
      long waiting,
      String takenBy,
      Instant takenAt,
      List<DepositLine> lines) {}

  /** {@code amount} luôn dương; dấu nằm ở {@code kind}. */
  record DepositLine(
      DepositStep kind,
      long amount,
      @Nullable String orderLabel,
      @Nullable String note,
      String actor,
      Instant at) {}
}
