package vn.omnistock.audit.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Kho neo nhật ký. Phải là tài khoản khác với kho ảnh. Thiếu mục nào thì ứng dụng không khởi động,
 * để không có chuyện chạy mà tưởng là đang neo.
 *
 * @param keep thời gian khóa, không rút ngắn được với tệp đã ghi
 */
@Validated
@ConfigurationProperties("omnistock.audit.anchor")
record AnchorProperties(
    @NotNull URI endpoint,
    @NotBlank String region,
    @NotBlank String bucket,
    @NotBlank String accessKey,
    @NotBlank String secretKey,
    @DefaultValue("400d") Duration keep) {
  /** Record tự in mọi trường; khóa không được lọt vào log. */
  @Override
  public String toString() {
    return "AnchorProperties[" + endpoint + ", " + bucket + "]";
  }
}
