package vn.omnistock.ordering.internal;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import java.util.Objects;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.DynamicUpdate;
import org.jspecify.annotations.Nullable;
import vn.omnistock.tenancy.VersionedEntity;

/**
 * Mức doanh thu của một năm mà chủ cửa hàng muốn được nhắc, và số đã bán trước khi dùng Omnistock.
 */
@Entity
@Getter(AccessLevel.PACKAGE)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@DynamicUpdate
class RevenueMark extends VersionedEntity {
  @Id private int year;
  private @Nullable Long mark;
  private long soldBefore;

  RevenueMark(int year) {
    this.year = year;
  }

  boolean is(@Nullable Long otherMark, long otherSoldBefore) {
    return Objects.equals(mark, otherMark) && soldBefore == otherSoldBefore;
  }

  void change(@Nullable Long newMark, long newSoldBefore) {
    mark = newMark;
    soldBefore = newSoldBefore;
  }
}
