package vn.omnistock.promotion.internal;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import org.jspecify.annotations.Nullable;
import vn.omnistock.promotion.internal.LoyaltyRules.Boost;
import vn.omnistock.tenancy.TenantEntity;

/** Một đợt nhân điểm trong một {@code revision} của luật. */
@Entity
@Immutable
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class LoyaltyBoost extends TenantEntity {
  @Id private UUID id;
  private int revision;
  private int position;
  private String name;
  private int tenths;
  private LocalDate startsOn;
  private LocalDate endsOn;
  private @Nullable LocalTime fromTime;
  private @Nullable LocalTime toTime;

  @JdbcTypeCode(SqlTypes.ARRAY)
  private List<Integer> days;

  @ElementCollection
  @CollectionTable(name = "loyalty_boost_store", joinColumns = @JoinColumn(name = "boost_id"))
  @Column(name = "store_id")
  private Set<UUID> storeIds = new HashSet<>();

  LoyaltyBoost(int revision, int position, Boost boost) {
    id = UUID.randomUUID();
    this.revision = revision;
    this.position = position;
    name = boost.name();
    tenths = boost.tenths();
    startsOn = boost.startsOn();
    endsOn = boost.endsOn();
    fromTime = boost.hours().from();
    toTime = boost.hours().to();
    days = boost.days();
    storeIds.addAll(boost.storeIds());
  }

  Boost boost() {
    return new Boost(
        name,
        tenths,
        startsOn,
        endsOn,
        fromTime == null ? null : fromTime.toString(),
        toTime == null ? null : toTime.toString(),
        List.copyOf(days),
        storeIds.stream().sorted().toList());
  }
}
