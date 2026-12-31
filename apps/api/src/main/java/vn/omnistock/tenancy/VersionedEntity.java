package vn.omnistock.tenancy;

import jakarta.persistence.MappedSuperclass;
import jakarta.persistence.Version;
import lombok.Getter;
import org.jspecify.annotations.Nullable;

/** Entity sửa được. Hai người sửa chồng nhau thì người sau bị từ chối (409), không ghi đè. */
@MappedSuperclass
public abstract class VersionedEntity extends TenantEntity {
  @Version @Getter private @Nullable Integer version;
}
