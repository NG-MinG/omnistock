package vn.omnistock.storage;

import java.net.URI;
import java.time.Duration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.profiles.ProfileFile;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/** Một tài khoản ở một kho chuẩn S3. */
public record S3Account(URI endpoint, String region, String accessKey, String secretKey) {
  public S3Client connect() {
    return S3Client.builder()
        .endpointOverride(endpoint)
        .region(Region.of(region))
        .credentialsProvider(
            StaticCredentialsProvider.create(AwsBasicCredentials.create(accessKey, secretKey)))
        .forcePathStyle(true) // kho ngoài AWS thường không có tên miền riêng cho từng bucket
        // Nhiều kho tương thích S3 chưa hiểu kiểu mã kiểm tra mới của AWS.
        .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
        .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
        .httpClientBuilder(
            UrlConnectionHttpClient.builder()
                .connectionTimeout(Duration.ofSeconds(2))
                .socketTimeout(Duration.ofSeconds(5)))
        .overrideConfiguration(c ->
            c.apiCallTimeout(Duration.ofSeconds(10))
                // Không đọc ~/.aws: đó là tài khoản riêng của người đang ngồi máy.
                .defaultProfileFile(ProfileFile.aggregator().build()))
        .build();
  }

  /** Record tự in mọi trường; khóa không được lọt vào log. */
  @Override
  public String toString() {
    return "S3Account[" + endpoint + "]";
  }
}
