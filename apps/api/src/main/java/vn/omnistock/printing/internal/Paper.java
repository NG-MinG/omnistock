package vn.omnistock.printing.internal;

import vn.omnistock.printing.PrintKind;

enum Paper {
  MM58,
  MM80,
  A5,
  A4;

  static Paper usualFor(PrintKind kind) {
    return kind == PrintKind.STOCK || kind == PrintKind.QUOTE ? A4 : MM80;
  }
}
