package vn.omnistock.promotion.internal;

import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import vn.omnistock.promotion.BillMembers;

@Component
@RequiredArgsConstructor
class AttachedMembers implements BillMembers {
  private final BillMemberRepository members;

  @Override
  @Transactional(readOnly = true)
  public Optional<UUID> of(UUID orderId) {
    return members.findById(orderId).map(BillMember::customerId);
  }
}
