package vn.omnistock.tenancy;

import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * Những gì khách được biết về nơi mình đang ngồi (TEN-6). {@code name} là "Cửa hàng, cửa hàng".
 *
 * @param training cửa hàng tập huấn: khách phải thấy đơn ở đây không có thật (TEN-5)
 */
public record StoreSign(
    String name,
    @Nullable UUID logoId,
    @Nullable String address,
    @Nullable String phone,
    boolean training) {}
