package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.error.BusinessException;
import vn.omnistock.tenancy.ContactText;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/stores")
@RequiredArgsConstructor
class StoreController {
  private final StoreService service;

  /**
   * @param version bản đang sửa; bỏ trống khi tạo mới. Trang web cũ không gửi trường này nên bị báo
   *     tải lại thay vì xóa mất địa chỉ.
   */
  record StoreRequest(
      @NotBlank @Size(max = 200) String name,
      @Size(max = 200) @Pattern(regexp = ContactText.ONE_LINE, message = ContactText.BROKEN_LINE)
          @Nullable String address,
      @Pattern(regexp = ContactText.PHONE, message = ContactText.BAD_PHONE) @Size(max = 30)
          @Nullable String phone,
      @Size(max = 200)
          @Pattern(regexp = "(?:[^\\p{Cntrl}]*\\n){0,3}[^\\p{Cntrl}]*", message = "Tối đa 4 dòng")
          @Nullable String receiptNote,
      @Nullable Integer version) {
    StoreView view(UUID id) {
      var place = address == null || address.isBlank() ? null : address.strip();
      return new StoreView(id, name.strip(), place, phone, receiptNote, version);
    }
  }

  @GetMapping
  List<StoreView> listStores(CurrentUser user) {
    return service.list(user);
  }

  @GetMapping("/{id}")
  StoreView getStore(CurrentUser user, @PathVariable UUID id) {
    return service.find(user, id).orElseThrow(BusinessException::notFound);
  }

  @PutMapping("/{id}")
  ResponseEntity<StoreView> putStore(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody StoreRequest request) {
    var saved = service.save(user, request.view(id));
    return ResponseEntity.status(saved.created() ? HttpStatus.CREATED : HttpStatus.OK)
        .body(saved.store());
  }
}
