package vn.omnistock.media.internal;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;

/** Hai nơi để ảnh tách nhau trong kho tệp, nên biết mã ảnh kín cũng không đọc được qua đường mở. */
@Getter(AccessLevel.PACKAGE)
@RequiredArgsConstructor
enum PhotoShelf {
  PUBLIC("photos"),
  RESTRICTED("restricted-photos");

  private final String folder;
}
