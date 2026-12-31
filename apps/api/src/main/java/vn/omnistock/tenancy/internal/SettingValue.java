package vn.omnistock.tenancy.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.Setting;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Một mức cửa hàng tự đặt. {@code storeId} trống là cho cả cửa hàng; {@code value} trống là đã trả
 * về.
 */
@Entity
@DynamicUpdate // database chỉ cho sửa giá trị
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SettingValue extends VersionedEntity {
  @Id private UUID id;
  private @Nullable UUID storeId;

  @Enumerated(EnumType.STRING)
  private Setting name;

  private @Nullable Long value;

  SettingValue(@Nullable UUID storeId, Setting name) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.name = name;
  }

  void change(@Nullable Long next) {
    value = next;
  }
}
