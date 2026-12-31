package vn.omnistock;

import static com.tngtech.archunit.core.domain.JavaModifier.PUBLIC;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noFields;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;
import vn.omnistock.audit.AuditLog;
import vn.omnistock.tenancy.TenantEntity;

/** Quy ước trong .claude/skills/java-conventions mà máy kiểm được. */
class ArchitectureTest {
  private static final JavaClasses MAIN =
      new ClassFileImporter()
          .withImportOption(new ImportOption.DoNotIncludeTests())
          .importPackages("vn.omnistock");

  @Test
  void internalClassesStayHidden() {
    classes()
        .that()
        .resideInAPackage("..internal..")
        .and()
        .areTopLevelClasses()
        .should()
        .notHaveModifier(PUBLIC)
        .check(MAIN);
  }

  @Test
  void everyEntityBelongsToATenant() {
    classes()
        .that()
        .areAnnotatedWith(Entity.class)
        .and()
        .doNotHaveFullyQualifiedName("vn.omnistock.tenancy.internal.Tenant")
        .and() // người đăng ký chưa có cửa hàng, docs/adr/0014
        .doNotHaveFullyQualifiedName("vn.omnistock.tenancy.internal.PilotRequest")
        .should()
        .beAssignableTo(TenantEntity.class)
        .check(MAIN);
  }

  @Test
  void moneyIsNeverFractional() {
    for (var type : new Class<?>[] {double.class, Double.class, float.class, BigDecimal.class}) {
      noFields().should().haveRawType(type).check(MAIN);
    }
  }

  @Test
  void controllersOnlyTalkToServices() {
    noClasses()
        .that()
        .areAnnotatedWith(RestController.class)
        .should()
        .dependOnClassesThat()
        .haveSimpleNameEndingWith("Repository")
        .orShould()
        .beAnnotatedWith(Transactional.class)
        .check(MAIN);
  }

  @Test
  void servicesDoNotKnowHttp() {
    noClasses()
        .that()
        .areAnnotatedWith(Service.class)
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("org.springframework.http..", "org.springframework.web..")
        .check(MAIN);
  }

  @Test
  void handWrittenSqlStaysInKnownPlaces() {
    noClasses()
        .that()
        .doNotBelongToAnyOf(AuditLog.class)
        .and()
        .resideOutsideOfPackage("vn.omnistock.audit.internal") // đọc sổ băm, ADR-0005
        .and()
        .haveSimpleNameNotContaining("TenantJpaDialect")
        .should()
        .dependOnClassesThat()
        .areAssignableTo(EntityManager.class)
        .orShould()
        .dependOnClassesThat()
        .resideInAPackage("org.springframework.jdbc..")
        .check(MAIN);
  }

  @Test
  void noFieldInjection() {
    noFields().should().beAnnotatedWith(Autowired.class).check(MAIN);
  }
}
