package vn.omnistock.risk.internal;

import java.time.LocalDate;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/audit-entries")
@RequiredArgsConstructor
class AuditController {
  private final AuditReader reader;

  @GetMapping
  AuditReader.AuditPage listAuditEntries(
      CurrentUser user,
      @RequestParam LocalDate from,
      @RequestParam LocalDate to,
      @RequestParam @Nullable UUID actor,
      @RequestParam @Nullable AuditGroup group,
      @RequestParam @Nullable Long before) {
    return reader.read(user, new AuditReader.Filter(from, to, actor, group), before);
  }
}
