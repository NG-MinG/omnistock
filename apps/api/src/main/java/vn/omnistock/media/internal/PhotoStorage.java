package vn.omnistock.media.internal;

import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;

@Component
@RequiredArgsConstructor
class PhotoStorage {
  static final String CONTENT_TYPE = "image/jpeg";

  private final S3Client s3;
  private final StorageProperties properties;

  void put(PhotoShelf shelf, UUID tenantId, UUID photoId, PhotoSize size, byte[] jpeg) {
    s3.putObject(
        r ->
            r.bucket(properties.bucket())
                .key(key(shelf, tenantId, photoId, size))
                .contentType(CONTENT_TYPE),
        RequestBody.fromBytes(jpeg));
  }

  Optional<byte[]> get(PhotoShelf shelf, UUID tenantId, UUID photoId, PhotoSize size) {
    try {
      var found =
          s3.getObjectAsBytes(
              r -> r.bucket(properties.bucket()).key(key(shelf, tenantId, photoId, size)));
      return Optional.of(found.asByteArray());
    } catch (NoSuchKeyException e) {
      return Optional.empty();
    }
  }

  private static String key(PhotoShelf shelf, UUID tenantId, UUID photoId, PhotoSize size) {
    return tenantId + "/" + shelf.folder() + "/" + photoId + "/" + size.path() + ".jpg";
  }
}
