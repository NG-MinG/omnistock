package vn.omnistock.tenancy.internal;

import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Role;

record Member(
    UUID userId,
    String email,
    @Nullable String name,
    Role role,
    @Nullable UUID shopRoleId,
    boolean active,
    Set<UUID> storeIds,
    @Nullable UUID photoId,
    MemberProfile profile) {}
