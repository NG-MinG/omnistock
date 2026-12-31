package vn.omnistock.audit.internal;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import vn.omnistock.storage.S3Account;

@Configuration(proxyBeanMethods = false)
@EnableScheduling
@EnableConfigurationProperties(AnchorProperties.class)
class AnchorConfig {
  /** Không đăng ký {@code S3Client} thành bean, để kho ảnh không thể nhận nhầm tài khoản này. */
  @Bean
  AuditAnchor auditAnchor(HeadReader reader, AnchorProperties p) {
    var account = new S3Account(p.endpoint(), p.region(), p.accessKey(), p.secretKey());
    return new AuditAnchor(reader, new AnchorVault(account.connect(), p.bucket()), p.keep());
  }
}
