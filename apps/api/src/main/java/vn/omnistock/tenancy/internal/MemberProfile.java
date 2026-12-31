package vn.omnistock.tenancy.internal;

import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.ContactText;

/** Chỉ người quản lý được nhân viên này mới thấy (docs/specs/TEN-13). */
@Embeddable
record MemberProfile(
    @Size(max = 30) @Pattern(regexp = "|" + ContactText.PHONE, message = ContactText.BAD_PHONE)
        @Nullable String phone,
    @Nullable LocalDate startedOn,
    @Size(max = 500) @Nullable String note) {
  static final MemberProfile NONE = new MemberProfile(null, null, null);

  MemberProfile cleaned() {
    return new MemberProfile(ContactText.clean(phone), startedOn, ContactText.clean(note));
  }

  /** Người đã nghỉ: cửa hàng không còn lý do giữ số điện thoại và ghi chú. */
  MemberProfile afterLeaving() {
    return new MemberProfile(null, startedOn, null);
  }
}
