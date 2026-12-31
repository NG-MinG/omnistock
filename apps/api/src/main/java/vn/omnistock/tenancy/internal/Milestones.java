package vn.omnistock.tenancy.internal;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.tenancy.CurrentUser;
import vn.omnistock.tenancy.Role;
import vn.omnistock.tenancy.SetupProgress;

@Service
@RequiredArgsConstructor
class Milestones implements SetupProgress {
  private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");

  private final TenantRepository tenants;

  /** Chủ cửa hàng xem cửa hàng mình còn thiếu gì để bán được (docs/specs/TEN-16). */
  @Transactional(readOnly = true)
  public List<Step> mine(CurrentUser user) {
    user.require(Role.OWNER);
    return tenants.stepsReached().stream().map(Step::valueOf).sorted().toList();
  }

  @Override
  @Transactional(propagation = Propagation.MANDATORY)
  public void reached(Step step) {
    var today = LocalDate.now(VIETNAM);
    // Hỏi trước: ON CONFLICT khóa dòng kể cả khi không đổi gì, sẽ bắt mọi đơn đóng cùng lúc xếp
    // hàng.
    if (!tenants.reachedOn(step.name(), today)) {
      tenants.recordMilestone(step.name(), today);
    }
  }
}
