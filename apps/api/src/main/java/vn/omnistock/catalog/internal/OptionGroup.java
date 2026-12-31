package vn.omnistock.catalog.internal;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import vn.omnistock.tenancy.VersionedEntity;

@Entity
@NoArgsConstructor(access = AccessLevel.PROTECTED)
class OptionGroup extends VersionedEntity implements Editable<Menu.OptionGroupView> {
  @Id
  @Getter(AccessLevel.PACKAGE)
  private UUID id;

  private String name;
  private int minSelect;
  private int maxSelect;
  // Luôn đổi khi sửa, kể cả khi chỉ sửa tùy chọn con, để phiên bản của nhóm tăng.
  private Instant updatedAt;

  @OneToMany(mappedBy = "group", cascade = CascadeType.PERSIST)
  private List<Option> options = new ArrayList<>();

  @SuppressWarnings("NullAway.Init") // điền nốt trước khi save
  OptionGroup(UUID id) {
    this.id = id;
  }

  @Override
  public Menu.OptionGroupView view() {
    var selling =
        options.stream()
            .filter(Option::active)
            .sorted(Comparator.comparingInt(Option::position))
            .map(Option::view)
            .toList();
    return new Menu.OptionGroupView(id, name, minSelect, maxSelect, selling, version());
  }

  boolean required() {
    return minSelect > 0;
  }

  /** Tùy chọn không còn trong danh sách thì ngừng bán, không xóa. */
  @Override
  public void apply(Menu.OptionGroupView wanted) {
    name = wanted.name();
    minSelect = wanted.minSelect();
    maxSelect = wanted.maxSelect();
    updatedAt = Instant.now();

    var known = options.stream().collect(Collectors.toMap(Option::id, Function.identity()));
    options.forEach(Option::retire);
    int position = 0;
    for (var o : wanted.options()) {
      var option = known.get(o.id());
      if (option == null) {
        option = new Option(o.id(), this);
        options.add(option);
      }
      option.sell(o, position++);
    }
  }
}
