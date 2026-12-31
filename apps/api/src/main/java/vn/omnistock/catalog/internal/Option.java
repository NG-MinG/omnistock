package vn.omnistock.catalog.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import vn.omnistock.catalog.SalesChannel;
import vn.omnistock.tenancy.TenantEntity;

/** Chỉ sửa qua {@link OptionGroup}, nên dùng phiên bản của nhóm. */
@Entity
@Table(name = "menu_option")
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class Option extends TenantEntity {
  @Id private UUID id;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "group_id", updatable = false)
  private OptionGroup group;

  private String name;
  private long price;
  private int position;
  private boolean active;

  @JdbcTypeCode(SqlTypes.ARRAY)
  @Getter(AccessLevel.NONE)
  private List<String> notSoldOn;

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  Option(UUID id, OptionGroup group) {
    this.id = id;
    this.group = group;
  }

  void sell(Menu.OptionView wanted, int newPosition) {
    name = wanted.name();
    price = wanted.price();
    notSoldOn = wanted.notSoldOn().stream().map(SalesChannel::name).toList();
    position = newPosition;
    active = true;
  }

  void retire() {
    active = false;
  }

  Menu.OptionView view() {
    return new Menu.OptionView(
        id, name, price, notSoldOn.stream().map(SalesChannel::valueOf).toList());
  }
}
