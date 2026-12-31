package vn.omnistock.media.internal;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.services.s3.S3Client;
import vn.omnistock.storage.S3Account;

@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(StorageProperties.class)
class MediaConfig {
  @Bean
  S3Client s3Client(StorageProperties storage) {
    return new S3Account(
            storage.endpoint(), storage.region(), storage.accessKey(), storage.secretKey())
        .connect();
  }
}
