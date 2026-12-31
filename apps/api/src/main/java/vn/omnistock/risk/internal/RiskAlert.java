package vn.omnistock.risk.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/** Một sự việc cần người xem lại. Nêu sự việc, không kết tội; kết luận chỉ ghi một lần. */
@Entity
@DynamicUpdate // database chỉ cho sửa số liệu và kết luận
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class RiskAlert extends VersionedEntity {
  enum Rule {
    CANCEL_AFTER_BILL,
    CANCEL_RATE,
    CASH_DIFFERENCE,
    DISCOUNT_AFTER_BILL,
    STOCK_LOSS,
    REFUND_WITHOUT_GOODS,
    POINTS_OFTEN,
    STAFF_TIP,
    GROUP_PRICE_OFTEN,
    /** {@code subjectId} là lần nhập, không phải đơn. */
    CHANNEL_PRICE_LOW;

    boolean aboutCustomer() {
      return this == POINTS_OFTEN || this == GROUP_PRICE_OFTEN;
    }

    boolean aboutOrder() {
      return this == CANCEL_AFTER_BILL
          || this == DISCOUNT_AFTER_BILL
          || this == REFUND_WITHOUT_GOODS;
    }
  }

  enum Outcome {
    CONFIRMED,
    FALSE_ALARM,
    UNCLEAR
  }

  /**
   * Số liệu của một luật. {@code usual} tính bằng phần nghìn. Ở {@code STOCK_LOSS}: {@code amount}
   * là số lượng mất theo đơn vị của vật tư, {@code usual} là tỷ lệ mất.
   */
  record Evidence(long amount, int hits, int sample, int usual) {
    static final Evidence NONE = new Evidence(0, 0, 0, 0);

    static Evidence amount(long amount) {
      return new Evidence(amount, 0, 0, 0);
    }
  }

  @Id private UUID id;
  private UUID storeId;

  @Enumerated(EnumType.STRING)
  private Rule rule;

  private UUID subjectId;
  private List<UUID> people;
  private long amount;
  private int hits;
  private int sample;
  private int usual;
  private @Nullable String message;
  private boolean named;

  private Instant raisedAt;
  private Instant updatedAt;

  @Enumerated(EnumType.STRING)
  private @Nullable Outcome outcome;

  private @Nullable String note;
  private @Nullable UUID concludedBy;
  private @Nullable Instant concludedAt;

  RiskAlert(UUID storeId, Rule rule, UUID subjectId) {
    id = UUID.randomUUID();
    this.storeId = storeId;
    this.rule = rule;
    this.subjectId = subjectId;
    people = List.of();
    named = true;
    raisedAt = Instant.now();
    updatedAt = raisedAt;
  }

  static RiskAlert tip(UUID storeId, UUID id, UUID sender, String message, boolean named) {
    var tip = new RiskAlert(storeId, Rule.STAFF_TIP, id);
    tip.id = id;
    tip.people = List.of(sender);
    tip.message = message;
    tip.named = named;
    return tip;
  }

  void update(Evidence evidence, List<UUID> involved) {
    people = Stream.concat(people.stream(), involved.stream()).distinct().toList();
    amount = evidence.amount();
    hits = evidence.hits();
    sample = evidence.sample();
    usual = evidence.usual();
    updatedAt = Instant.now();
  }

  boolean sameTip(UUID store, UUID sender, String text, boolean showName) {
    return rule == Rule.STAFF_TIP
        && storeId.equals(store)
        && people.contains(sender)
        && text.equals(message)
        && named == showName;
  }

  boolean concludedAs(Outcome other, @Nullable String otherNote) {
    return outcome == other && Objects.equals(note, otherNote);
  }

  void conclude(Outcome result, @Nullable String why, UUID by) {
    outcome = result;
    note = why;
    concludedBy = by;
    concludedAt = Instant.now();
  }
}
