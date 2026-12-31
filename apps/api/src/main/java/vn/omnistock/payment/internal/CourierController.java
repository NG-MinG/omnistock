package vn.omnistock.payment.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.payment.internal.Courier.CourierView;
import vn.omnistock.tenancy.CurrentUser;

@RestController
@RequestMapping("/api/v1/couriers")
@RequiredArgsConstructor
class CourierController {
  private final CourierService couriers;

  record CourierRequest(
      @NotBlank @Size(max = 60) String name,
      @Size(max = 20) @Nullable String phone,
      @NotNull Boolean active,
      @Nullable Integer version) {}

  @GetMapping
  List<CourierView> listCouriers(CurrentUser user) {
    return couriers.list(user);
  }

  @PutMapping("/{id}")
  CourierView putCourier(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody CourierRequest body) {
    var phone = body.phone() == null || body.phone().isBlank() ? null : body.phone().strip();
    return couriers.save(
        user, new CourierView(id, body.name().strip(), phone, body.active(), body.version()));
  }
}
