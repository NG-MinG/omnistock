package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.internal.ShopReason.Use;
import vn.omnistock.tenancy.internal.ShopReasonService.ShopReasons;

@RestController
@RequiredArgsConstructor
class ShopReasonController {
  private final ShopReasonService reasons;

  record ShopReasonsRequest(@NotNull @Size(max = 6) List<@NotBlank @Size(max = 40) String> labels) {
    @AssertTrue(message = "Có hai lý do trùng nhau")
    boolean isDistinct() {
      return labels == null
          || tidied().stream().map(l -> l.toLowerCase(Locale.ROOT)).distinct().count()
              == labels.size();
    }

    List<String> tidied() {
      return labels.stream().filter(Objects::nonNull).map(ShopReasonsRequest::tidy).toList();
    }

    private static String tidy(String label) {
      return label.strip().replaceAll("\\s+", " ");
    }
  }

  /** Lý do cửa hàng tự thêm; chọn thì gửi {@code OTHER} kèm chữ này ở {@code note}. */
  @GetMapping("/api/v1/reasons")
  List<ShopReasons> listReasons(CurrentUser user) {
    return reasons.list();
  }

  @PutMapping("/api/v1/reasons/{usedFor}")
  List<ShopReasons> putReasons(
      CurrentUser user, @PathVariable Use usedFor, @Valid @RequestBody ShopReasonsRequest request) {
    return reasons.change(user, usedFor, request.tidied());
  }
}
