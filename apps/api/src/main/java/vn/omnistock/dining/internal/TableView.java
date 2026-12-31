package vn.omnistock.dining.internal;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;

/**
 * @param surcharge phụ thu cho mỗi lượt khách; gửi trống là giữ như đang có
 * @param hourlyRate giá một giờ ngồi, 0 là không tính giờ; gửi trống là giữ như đang có
 * @param minuteStep làm tròn lên theo số phút này; gửi trống là giữ như đang có
 * @param version phiên bản người gửi đang sửa; tạo mới thì bỏ trống
 */
record TableView(
    UUID id,
    @NotBlank @Size(max = 50) String area,
    @NotBlank @Size(max = 50) String name,
    @NotNull Integer position,
    @NotNull Boolean active,
    @Nullable @Min(0) @Max(10_000_000) Long surcharge,
    @Nullable @Min(0) @Max(10_000_000) Long hourlyRate,
    @Nullable Integer minuteStep,
    @Nullable Integer version) {
  private static final Set<Integer> STEPS = Set.of(1, 5, 15, 30, 60);

  @AssertTrue(message = "Chỉ làm tròn theo 1, 5, 15, 30 hoặc 60 phút")
  @JsonIgnore
  boolean isMinuteStepKnown() {
    return minuteStep == null || STEPS.contains(minuteStep);
  }

  TableView normalized(UUID id, DiningTable current, @Nullable Integer version) {
    return new TableView(
        id,
        area.strip(),
        name.strip(),
        position,
        active,
        surcharge == null ? current.surcharge() : surcharge,
        hourlyRate == null ? current.hourlyRate() : hourlyRate,
        minuteStep == null ? current.minuteStep() : minuteStep,
        version);
  }
}
