package vn.omnistock.webshop.internal;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * @param orderOrigin địa chỉ trang đặt hàng, ví dụ {@code https://dat.example.vn}. Thẻ xem trước
 *     cần địa chỉ ảnh đầy đủ; trống thì thẻ chỉ có chữ. Không suy ra từ header vì người gọi đổi
 *     được.
 */
@Validated
@ConfigurationProperties("omnistock.web")
record WebProperties(
    @NotNull
        @DefaultValue("")
        @Pattern(
            regexp = "(https?://[A-Za-z0-9.:-]+)?",
            message = "chỉ gồm giao thức và tên miền, không có dấu / ở cuối")
        String orderOrigin) {}
