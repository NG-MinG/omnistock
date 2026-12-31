package vn.omnistock;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class ModuleBoundaryTest {
  @Test
  void modulesOnlyUseEachOthersPublicApi() {
    ApplicationModules.of(OmnistockApplication.class).verify();
  }
}
