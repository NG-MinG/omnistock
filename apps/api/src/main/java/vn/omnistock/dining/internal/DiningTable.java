package vn.omnistock.dining.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class DiningTable extends VersionedEntity {
  @Id private UUID id;
  private UUID storeId;
  private String area;
  private String name;
  private int position;
  private boolean active;
  private long surcharge;
  private long hourlyRate;
  private int minuteStep;
  private @Nullable String qrSecret;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  DiningTable(UUID id, UUID storeId) {
    this.id = id;
    this.storeId = storeId;
    minuteStep = 1;
  }

  void apply(TableView wanted) {
    area = wanted.area();
    name = wanted.name();
    position = wanted.position();
    active = wanted.active();
    surcharge = wanted.surcharge() == null ? surcharge : wanted.surcharge();
    hourlyRate = wanted.hourlyRate() == null ? hourlyRate : wanted.hourlyRate();
    minuteStep = wanted.minuteStep() == null ? minuteStep : wanted.minuteStep();
  }

  void useQrSecret(String secret) {
    qrSecret = secret;
  }

  TableView view() {
    return new TableView(
        id, area, name, position, active, surcharge, hourlyRate, minuteStep, version());
  }
}
