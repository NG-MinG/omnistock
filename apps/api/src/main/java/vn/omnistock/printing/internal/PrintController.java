package vn.omnistock.printing.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.internal.PrintViews.PrintLogView;
import vn.omnistock.printing.internal.PrintViews.PrintTemplateView;
import vn.omnistock.printing.internal.PrintViews.PrintView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores/{storeId}")
@RequiredArgsConstructor
class PrintController {
  private final PrintService prints;
  private final PrintTemplateService templates;

  /** {@code part}: khu bếp, chỉ với phiếu bếp. */
  record PrintRequest(
      @NotNull PrintKind kind,
      @NotNull UUID documentId,
      @Size(min = 1, max = 100) @Nullable String part) {}

  /** {@code layout}: thiếu thì giữ bố cục đang có; có thì {@code hidden} tính theo bố cục. */
  record PrintTemplateRequest(
      @NotNull Paper paper,
      @NotNull @Size(max = 10) Set<@NotNull PrintPart> hidden,
      @Size(max = PrintLayout.MOST_BLOCKS) @Nullable List<@NotNull @Valid LayoutBlock> layout,
      @NotNull @Min(0) Integer version) {}

  /** Ghi sổ trước, rồi trình duyệt mới mở hộp in. */
  @PutMapping("/prints/{id}")
  PrintView putPrint(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable UUID id,
      @Valid @RequestBody PrintRequest body) {
    return prints.print(user, storeId, id, body.kind(), body.documentId(), body.part());
  }

  @GetMapping("/prints")
  PrintLogView listPrints(
      CurrentUser user,
      @PathVariable UUID storeId,
      @RequestParam(required = false) @Nullable PrintKind kind,
      @RequestParam(required = false) @Nullable UUID by,
      @RequestParam(defaultValue = "false") boolean again,
      @RequestParam(required = false) @Nullable UUID before,
      @RequestParam(defaultValue = "50") @Min(1) @Max(201) int size) {
    return prints.list(user, storeId, kind, by, again, before, size);
  }

  @GetMapping("/print-templates")
  List<PrintTemplateView> listPrintTemplates(CurrentUser user, @PathVariable UUID storeId) {
    return templates.list(user, storeId);
  }

  @PutMapping("/print-templates/{kind}")
  PrintTemplateView putPrintTemplate(
      CurrentUser user,
      @PathVariable UUID storeId,
      @PathVariable PrintKind kind,
      @Valid @RequestBody PrintTemplateRequest body) {
    return templates.change(
        user, storeId, kind, body.paper(), body.hidden(), body.layout(), body.version());
  }
}
