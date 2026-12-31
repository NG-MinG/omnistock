package vn.omnistock.media.internal;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Semaphore;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import vn.omnistock.error.BusinessException;
import vn.omnistock.media.RestrictedPhotos;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Right;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.StoreDirectory;
import vn.omnistock.tenancy.TrainingDirectory;

/** Quy tắc và quyền: docs/specs/CAT-4. */
@Service
@RequiredArgsConstructor
class PhotoService implements RestrictedPhotos {
  private static final int MAX_PHOTOS = 5_000;
  private static final int MAX_RESTRICTED_PER_DAY = 200;

  /** Mỗi ảnh lúc giải mã chiếm tới vài chục MB, nên không xử lý nhiều ảnh cùng lúc. */
  private final Semaphore decoding = new Semaphore(2, true);

  private final PhotoRepository photos;
  private final PhotoStorage storage;
  private final StoreDirectory stores;
  private final TrainingDirectory training;
  private final TransactionTemplate transaction;

  UUID upload(CurrentUser user, InputStream jpeg) throws IOException {
    transaction.executeWithoutResult(t -> requireEditor(user));
    return store(PhotoShelf.PUBLIC, user, jpeg);
  }

  @Override
  public UUID save(CurrentUser user, InputStream jpeg) throws IOException {
    return store(PhotoShelf.RESTRICTED, user, jpeg);
  }

  /** Không mở transaction bao ngoài: ghi kho tệp là gọi mạng. */
  private UUID store(PhotoShelf shelf, CurrentUser user, InputStream input) throws IOException {
    // Đọc dư một byte là đủ biết tệp quá lớn, không nhận hết vào bộ nhớ.
    var jpeg = input.readNBytes(PhotoCodec.MAX_BYTES + 1);
    if (jpeg.length > PhotoCodec.MAX_BYTES) {
      throw BusinessException.invalid("PHOTO_TOO_LARGE", "Ảnh quá lớn, hãy chọn ảnh nhỏ hơn");
    }
    var id = idOf(shelf, user.tenantId(), jpeg);
    boolean known = Boolean.TRUE.equals(transaction.execute(t -> isStored(shelf, id)));
    if (!known) {
      resize(jpeg).forEach((size, bytes) -> storage.put(shelf, user.tenantId(), id, size, bytes));
      transaction.executeWithoutResult(
          t -> photos.add(id, user.userId(), shelf == PhotoShelf.RESTRICTED));
    }
    return id;
  }

  @Override
  public boolean exists(UUID id) {
    return photos.existsByIdAndRestrictedTrue(id);
  }

  byte[] readPublic(UUID tenantId, UUID photoId, String size) {
    var wanted = PhotoSize.of(size).orElseThrow(BusinessException::notFound);
    return storage
        .get(PhotoShelf.PUBLIC, tenantId, photoId, wanted)
        // Cửa hàng tập huấn chỉ chép dòng ảnh, tệp vẫn ở cửa hàng thật.
        .or(() ->
            training
                .realShopOf(tenantId)
                .flatMap(real -> storage.get(PhotoShelf.PUBLIC, real, photoId, wanted)))
        .orElseThrow(BusinessException::notFound);
  }

  @Override
  public byte[] read(UUID tenantId, UUID photoId, String size) {
    return read(PhotoShelf.RESTRICTED, tenantId, photoId, size);
  }

  private byte[] read(PhotoShelf shelf, UUID tenantId, UUID photoId, String size) {
    return PhotoSize.of(size)
        .flatMap(s -> storage.get(shelf, tenantId, photoId, s))
        .orElseThrow(BusinessException::notFound);
  }

  private boolean isStored(PhotoShelf shelf, UUID id) {
    if (photos.existsById(id)) {
      return true;
    }
    boolean full =
        switch (shelf) {
          case PUBLIC -> photos.countByRestrictedFalse() >= MAX_PHOTOS;
          case RESTRICTED ->
              photos.countByRestrictedTrueAndCreatedAtAfter(Instant.now().minus(1, ChronoUnit.DAYS))
                  >= MAX_RESTRICTED_PER_DAY;
        };
    if (full) {
      throw BusinessException.conflict("PHOTO_LIMIT", "Cửa hàng đã dùng hết số ảnh cho phép");
    }
    return false;
  }

  private Map<PhotoSize, byte[]> resize(byte[] jpeg) {
    decoding.acquireUninterruptibly();
    try {
      return PhotoCodec.resize(jpeg);
    } finally {
      decoding.release();
    }
  }

  private void requireEditor(CurrentUser user) {
    user.require(Role.OWNER, Role.MANAGER);
    user.requireAnyRight(Right.MENU, Right.RECIPE);
    if (!stores.canAccessAll(user)) {
      throw new AccessDeniedException("Cần phụ trách mọi chi nhánh");
    }
  }

  /**
   * Mã cửa hàng nằm trong phần băm nên cửa hàng khác gửi cùng ảnh ra mã khác, và không ai tự đặt
   * được mã.
   */
  private static UUID idOf(PhotoShelf shelf, UUID tenantId, byte[] jpeg) {
    try {
      var digest = MessageDigest.getInstance("SHA-256");
      if (shelf == PhotoShelf.RESTRICTED) {
        digest.update((byte) 1); // cùng tệp ở hai nơi phải ra hai mã
      }
      digest.update(tenantId.toString().getBytes(StandardCharsets.US_ASCII));
      var hash = ByteBuffer.wrap(digest.digest(jpeg));
      return new UUID(hash.getLong(), hash.getLong());
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e); // JDK nào cũng có SHA-256
    }
  }
}
