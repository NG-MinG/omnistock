package vn.omnistock.media.internal;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import vn.omnistock.error.BusinessException;
import vn.omnistock.media.RestrictedPhotos;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.StaffPhotos;

/** Quy tắc: docs/specs/TEN-7. Không mở transaction ở đây: ghi và đọc kho tệp là gọi mạng. */
@Service
@RequiredArgsConstructor
class StaffPhotoService {
  private final StaffPhotos staff;
  private final RestrictedPhotos photos;

  UUID change(CurrentUser user, UUID userId, InputStream jpeg) throws IOException {
    staff.requireManageable(user, userId);
    var id = photos.save(user, jpeg);
    staff.change(user, userId, id);
    return id;
  }

  void remove(CurrentUser user, UUID userId) {
    staff.change(user, userId, null);
  }

  byte[] read(CurrentUser user, UUID userId, String size) {
    var id = staff.find(user, userId);
    if (id == null) {
      throw BusinessException.notFound();
    }
    return photos.read(user.tenantId(), id, size);
  }
}
