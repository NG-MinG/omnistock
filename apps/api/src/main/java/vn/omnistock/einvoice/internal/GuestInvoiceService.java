package vn.omnistock.einvoice.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.einvoice.internal.GuestInvoice.State;
import vn.omnistock.error.BusinessException;
import vn.omnistock.ordering.Orders;
import vn.omnistock.ordering.Orders.Sale;
import vn.omnistock.ordering.Orders.SaleState;
import vn.omnistock.tenancy.Guest;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.Settings;
import vn.omnistock.tenancy.StoreDirectory;

/** Khách tự điền từ mã QR trên phiếu. Quy tắc: docs/specs/EIN-1, mục "Lạm dụng". */
@Service
@RequiredArgsConstructor
class GuestInvoiceService {
  private final InvoiceCodeRepository codes;
  private final InvoiceRequestRepository requests;
  private final InvoiceService invoices;
  private final Orders orders;
  private final Settings settings;
  private final StoreDirectory stores;

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public GuestInvoice see(Guest guest) {
    var code = code(guest);
    var sale = orders.sales(List.of(code.orderId())).get(code.orderId());
    if (sale == null) {
      throw BusinessException.unknownBillCode();
    }
    return view(guest, code, sale);
  }

  /** Gửi lại từ cùng điện thoại là sửa, nên mất mạng giữa chừng cũng không thành hai yêu cầu. */
  @Transactional
  public GuestInvoice fill(Guest guest, Buyer buyer) {
    var code = code(guest);
    var sale = orders.lockSale(code.storeId(), code.orderId());
    switch (view(guest, code, sale).state()) {
      case GONE ->
          throw BusinessException.conflict(
              "ORDER_CLOSED", "Bill này đã đổi. Nhờ cửa hàng in lại phiếu giúp bạn");
      case EXPIRED ->
          throw BusinessException.conflict(
              "INVOICE_EXPIRED", "Đã quá hạn tự điền. Nhờ cửa hàng ghi giúp bạn");
      case TAKEN ->
          throw BusinessException.conflict(
              "INVOICE_ASKED", "Bill này đã có thông tin hóa đơn. Cần sửa thì nhờ cửa hàng");
      case SENT -> requests.findCurrent(sale.id()).orElseThrow().change(buyer);
      case READY ->
          requests.save(
              invoices.create(
                  new InvoiceRequest(
                      UUID.randomUUID(), code.storeId(), sale, buyer, null, guest.deviceHash()),
                  sale));
    }
    requests.flush();
    return view(guest, code, sale);
  }

  private InvoiceCode code(Guest guest) {
    return codes
        .findBySecret(guest.secret())
        .filter(c -> settings.at(c.storeId()).on(Setting.INVOICE_BY_GUEST))
        .orElseThrow(BusinessException::unknownBillCode);
  }

  private GuestInvoice view(Guest guest, InvoiceCode code, Sale sale) {
    var sign = stores.signForGuests(code.storeId());
    var closedAt = sale.closedAt();
    var until =
        closedAt == null
            ? null
            : closedAt.plus(
                Duration.ofHours(settings.at(code.storeId()).count(Setting.INVOICE_GUEST_HOURS)));
    return new GuestInvoice(
        sign.name(),
        sign.training(),
        sale.number(),
        sale.day(),
        sale.total(),
        state(guest, sale, until),
        until);
  }

  private State state(Guest guest, Sale sale, @Nullable Instant until) {
    if (sale.state() == SaleState.GONE) {
      return State.GONE;
    }
    boolean late = until != null && until.isBefore(Instant.now());
    return requests
        .findCurrent(sale.id())
        .map(r ->
            !late && r.editable() && guest.deviceHash().equals(r.askedDevice())
                ? State.SENT
                : State.TAKEN)
        .orElse(late ? State.EXPIRED : State.READY);
  }
}
