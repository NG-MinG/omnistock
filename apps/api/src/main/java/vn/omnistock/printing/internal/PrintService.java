package vn.omnistock.printing.internal;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.error.BusinessException;
import vn.omnistock.printing.PrintKind;
import vn.omnistock.printing.PrintSource;
import vn.omnistock.printing.internal.PrintViews.PrintLogView;
import vn.omnistock.printing.internal.PrintViews.PrintPerson;
import vn.omnistock.printing.internal.PrintViews.PrintView;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StaffDirectory;
import vn.omnistock.tenancy.StoreDirectory;

/** Sổ phiếu đã in. Quy tắc: docs/specs/PRN-1. */
@Service
@RequiredArgsConstructor
class PrintService {
  private static final Duration PEOPLE_SHOWN = Duration.ofDays(90);
  private static final PrintSource.Document UNKNOWN = new PrintSource.Document("");
  private static final UUID LAST_ID = new UUID(-1L, -1L);

  private final PrintEntryRepository entries;
  private final List<PrintSource> sources;
  private final StoreDirectory stores;
  private final StaffDirectory staff;
  private final AuditLog audit;

  @Transactional
  public PrintView print(
      CurrentUser user,
      UUID storeId,
      UUID id,
      PrintKind kind,
      UUID documentId,
      @Nullable String part) {
    if (part != null && kind != PrintKind.KITCHEN) {
      throw BusinessException.invalid("NO_PART", "Chỉ phiếu bếp mới chia theo khu");
    }
    entries.lockDocument(documentId);
    var sent = entries.findById(id);
    if (sent.isPresent()) {
      stores.requireAccess(user, storeId);
      if (!sent.get().sameAs(storeId, kind, documentId, part, user.userId())) {
        throw BusinessException.conflict("PRINT_REUSED", "Mã này đã dùng cho lần in khác");
      }
      return views(List.of(sent.get())).getFirst();
    }
    var printed = source(kind).print(user, storeId, kind, documentId, part);
    var counted = printed.number();
    int number = counted == null ? entries.lastNumber(kind, documentId, part) + 1 : counted;
    var entry =
        entries.saveAndFlush(
            new PrintEntry(
                id, storeId, kind, documentId, printed.orderId(), part, number, user.userId()));
    if (number > 1) {
      audit.record(
          user.userId(),
          "PRINTED_AGAIN",
          Map.of("kind", kind, "documentId", documentId, "number", number));
    }
    return views(List.of(entry)).getFirst();
  }

  @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
  public PrintLogView list(
      CurrentUser user,
      UUID storeId,
      @Nullable PrintKind kind,
      @Nullable UUID by,
      boolean again,
      @Nullable UUID before,
      int size) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireRight(Right.DAY);
    stores.requireAccess(user, storeId);
    var last =
        before == null
            ? null
            : entries
                .findById(before)
                .filter(e -> e.storeId().equals(storeId))
                .orElseThrow(BusinessException::notFound);
    var found =
        entries.latest(
            storeId,
            kind,
            by,
            again,
            last == null ? Instant.now().plus(Duration.ofDays(1)) : last.printedAt(),
            last == null ? LAST_ID : last.id(),
            Limit.of(size));
    var people = entries.peopleSince(storeId, Instant.now().minus(PEOPLE_SHOWN));
    return new PrintLogView(
        views(found),
        staff.displayNames(people).entrySet().stream()
            .map(p -> new PrintPerson(p.getKey(), p.getValue()))
            .sorted(Comparator.comparing(PrintPerson::name))
            .toList());
  }

  private List<PrintView> views(List<PrintEntry> found) {
    var names = staff.displayNames(found.stream().map(PrintEntry::printedBy).distinct().toList());
    var documents =
        found.stream()
            .collect(
                Collectors.groupingBy(
                    PrintEntry::kind,
                    Collectors.mapping(PrintEntry::documentId, Collectors.toSet())))
            .entrySet()
            .stream()
            .collect(
                Collectors.toMap(
                    Map.Entry::getKey,
                    k -> source(k.getKey()).documents(k.getKey(), k.getValue())));
    return found.stream()
        .map(e -> {
          var document =
              documents.getOrDefault(e.kind(), Map.of()).getOrDefault(e.documentId(), UNKNOWN);
          return new PrintView(
              e.id(),
              e.kind(),
              e.documentId(),
              e.orderId(),
              e.part(),
              document.title(),
              document.day(),
              e.number(),
              names.getOrDefault(e.printedBy(), ""),
              e.printedAt());
        })
        .toList();
  }

  private PrintSource source(PrintKind kind) {
    return sources.stream()
        .filter(s -> s.kinds().contains(kind))
        .findFirst()
        .orElseThrow(() -> new IllegalStateException("Chưa có nơi giữ phiếu " + kind));
  }
}
