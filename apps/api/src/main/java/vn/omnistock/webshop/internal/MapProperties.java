package vn.omnistock.webshop.internal;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Tài khoản bản đồ. Để trống {@code key} thì không cửa hàng nào chọn được phí theo km.
 *
 * @param quoteSecret khóa ký phiếu báo phí; mọi bản API phải dùng chung một khóa
 * @param callsPerDay trần của cả Omnistock mỗi ngày, từng bản API đếm riêng
 */
@Validated
@ConfigurationProperties("omnistock.maps")
record MapProperties(
    @NotNull @DefaultValue("https://maps.track-asia.com") URI endpoint,
    @NotNull @DefaultValue("") String key,
    @NotNull @DefaultValue("") String quoteSecret,
    @Positive @DefaultValue("20000") int callsPerDay) {
  private static final int SHORTEST_SECRET = 32;

  boolean ready() {
    return !key.isBlank();
  }

  @AssertTrue(message = "có khóa bản đồ thì phải có khóa ký phiếu báo phí dài từ 32 ký tự")
  boolean isSigned() {
    return !ready() || quoteSecret.length() >= SHORTEST_SECRET;
  }

  /** Record tự in mọi trường; khóa không được lọt vào log. */
  @Override
  public String toString() {
    return "MapProperties[" + endpoint + ", ready=" + ready() + "]";
  }
}
