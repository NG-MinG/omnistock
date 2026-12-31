package vn.omnistock.media.internal;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Kho tệp chuẩn S3. Thiếu mục nào thì ứng dụng không khởi động. */
@Validated
@ConfigurationProperties("omnistock.storage")
record StorageProperties(
    @NotNull URI endpoint,
    @NotBlank String region,
    @NotBlank String bucket,
    @NotBlank String accessKey,
    @NotBlank String secretKey) {
  /** Record tự in mọi trường; khóa không được lọt vào log. */
  @Override
  public String toString() {
    return "StorageProperties[" + endpoint + ", " + bucket + "]";
  }
}
