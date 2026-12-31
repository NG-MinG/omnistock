package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;

/** Người liên hệ của cửa hàng hoặc đại lý đang chọn. */
@RestController
@RequestMapping("/api/v1/contact")
@RequiredArgsConstructor
class ContactController {
  private final ContactService service;

  @GetMapping
  TenantContact getContact(CurrentUser user) {
    return service.find(user);
  }

  @PutMapping
  TenantContact putContact(CurrentUser user, @Valid @RequestBody TenantContact contact) {
    return service.change(user, contact);
  }
}
