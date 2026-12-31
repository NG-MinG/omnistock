package vn.omnistock.tenancy.internal;

import java.util.Set;
import java.util.UUID;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;

/**
 * @param people số người đang làm với vai trò này
 */
record ShopRoleView(
    UUID id,
    String name,
    Set<Role> roles,
    Set<Right> denied,
    boolean active,
    long people,
    int version) {}
