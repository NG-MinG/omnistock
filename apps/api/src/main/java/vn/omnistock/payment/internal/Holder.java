package vn.omnistock.payment.internal;

import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import vn.omnistock.catalog.SalesChannel;

/** Bên đang giữ tiền hộ cửa hàng: đúng một trong hai, sàn hoặc đơn vị giao hàng. */
record Holder(@Nullable SalesChannel channel, @Nullable UUID courierId) {
  Holder {
    if ((channel == null) == (courierId == null)) {
      throw new IllegalArgumentException("Sổ phải của đúng một bên");
    }
  }

  /** Tên sổ, trùng cột {@code account} trong database. */
  String account() {
    return channel != null ? channel.name() : Objects.requireNonNull(courierId).toString();
  }

  static Optional<Holder> parse(String account) {
    var channel = Stream.of(SalesChannel.values()).filter(c -> c.name().equals(account)).findAny();
    if (channel.isPresent()) {
      return Optional.of(new Holder(channel.get(), null));
    }
    try {
      return Optional.of(new Holder(null, UUID.fromString(account)));
    } catch (IllegalArgumentException _) {
      return Optional.empty();
    }
  }
}
