package vn.omnistock.tenancy.internal;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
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
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;

@RestController
@RequestMapping("/api/v1/shop-roles")
@RequiredArgsConstructor
class ShopRoleController {
  record ShopRoleRequest(
      @NotBlank @Size(max = 50) @Pattern(regexp = "\\P{C}*") String name,
      @NotNull @Size(min = 1, max = 5) Set<@NotNull Role> roles,
      @NotNull Set<@NotNull Right> denied,
      @NotNull Boolean active,
      @Nullable Integer version) {}

  private final ShopRoleService roles;

  @GetMapping
  List<ShopRoleView> listShopRoles(CurrentUser user) {
    return roles.list(user);
  }

  @PutMapping("/{id}")
  ShopRoleView putShopRole(
      CurrentUser user, @PathVariable UUID id, @Valid @RequestBody ShopRoleRequest r) {
    return roles.save(user, id, r.name(), r.roles(), r.denied(), r.active(), r.version());
  }
}
