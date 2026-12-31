package vn.omnistock.tenancy;

import org.jspecify.annotations.Nullable;

/** Cách viết chung của các mục liên hệ trong mọi hồ sơ. */
public final class ContactText {
  // 10 số (tổ chức), 10 số + 3 số (đơn vị phụ thuộc), 12 số (mã định danh cá nhân).
  // Nguồn và phần chưa xác minh: docs/04-phap-ly-tuan-thu.md, mục 3.
  public static final String TAX_CODE = "\\d{10}(-\\d{3})?|\\d{12}";
  public static final String BAD_TAX_CODE = "Mã số thuế gồm 10 số, 10 số-3 số, hoặc 12 số";
  public static final String PHONE = "[+(]?\\d(?:[ .()-]{0,2}\\d){7,14}";
  public static final String BAD_PHONE = "Số điện thoại có 8 tới 15 chữ số";
  public static final String ONE_LINE = "\\P{Cntrl}*";
  public static final String BROKEN_LINE = "Chỉ viết trên một dòng";

  private ContactText() {}

  /** Trống và toàn dấu cách đều là không có. */
  public static @Nullable String clean(@Nullable String typed) {
    return typed == null || typed.isBlank() ? null : typed.strip();
  }
}
