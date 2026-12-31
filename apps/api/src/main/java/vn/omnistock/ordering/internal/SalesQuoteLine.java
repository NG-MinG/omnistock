package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.Immutable;
import vn.omnistock.catalog.MenuQuotes.Quote;
import vn.omnistock.tenancy.TenantEntity;

@Entity
@Immutable
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class SalesQuoteLine extends TenantEntity {
  @Id private UUID id;
  private UUID quoteId;
  private int position;
  private UUID itemId;
  private String name;
  private int quantity;

  /** Giá máy tính lúc lập, để thấy đã bớt bao nhiêu. */
  private long listPrice;

  private long price;

  SalesQuoteLine(UUID quoteId, int position, Quote item, int quantity, long price) {
    id = UUID.randomUUID();
    this.quoteId = quoteId;
    this.position = position;
    itemId = item.itemId();
    name = item.name();
    this.quantity = quantity;
    listPrice = item.unitPrice();
    this.price = price;
  }

  long amount() {
    return Math.multiplyExact(price, quantity);
  }
}
