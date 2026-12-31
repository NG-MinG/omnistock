package vn.omnistock.tenancy.internal;

import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Role;

/** Lời mời chưa nhận. Không có mã: hệ thống chỉ giữ băm. */
record PendingInvitation(
    UUID id,
    String email,
    @Nullable String name,
    Role role,
    @Nullable UUID shopRoleId,
    Set<UUID> storeIds,
    /* Trống: người mời không thuộc cửa hàng. */ @Nullable String invitedBy,
    Instant expiresAt,
    boolean expired) {}
