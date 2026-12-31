package vn.omnistock.audit.internal;

import java.util.List;
import java.util.UUID;

/** Dòng nhật ký cuối của một cửa hàng. {@code hash}: chữ thập lục phân. */
record Head(UUID tenant, long seq, String hash) {
  /** Nội dung một tệp neo. */
  record Heads(List<Head> heads) {}
}
