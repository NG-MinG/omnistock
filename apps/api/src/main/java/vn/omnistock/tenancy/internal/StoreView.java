package vn.omnistock.tenancy.internal;

import java.util.Objects;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

record StoreView(
    UUID id,
    String name,
    @Nullable String address,
    @Nullable String phone,
    @Nullable String receiptNote,
    @Nullable Integer version) {

  boolean sameContent(StoreView other) {
    return name.equals(other.name)
        && Objects.equals(address, other.address)
        && Objects.equals(phone, other.phone)
        && Objects.equals(receiptNote, other.receiptNote);
  }

  /** Nơi gọi không gửi dòng cuối phiếu thì giữ như cũ; chuỗi rỗng là bỏ. */
  StoreView withReceiptNote(@Nullable String kept) {
    var note = receiptNote == null ? kept : ContactText.clean(receiptNote);
    return new StoreView(id, name, address, phone, note, version);
  }
}
