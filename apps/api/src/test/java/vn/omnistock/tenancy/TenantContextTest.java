package vn.omnistock.tenancy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalStateException;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronizationManager;

class TenantContextTest {
  @Test
  void isOnlyVisibleInsideTheScope() {
    var tenant = UUID.randomUUID();
    assertThat(TenantContext.current()).isEmpty();
    assertThat(TenantContext.callAs(tenant, TenantContext::current)).contains(tenant);
    assertThat(TenantContext.current()).isEmpty();
  }

  @Test
  void cannotSwitchTenantInsideATransaction() {
    TransactionSynchronizationManager.setActualTransactionActive(true);
    try {
      assertThatIllegalStateException()
          .isThrownBy(() -> TenantContext.callAs(UUID.randomUUID(), () -> null));
    } finally {
      TransactionSynchronizationManager.clear();
    }
  }
}
