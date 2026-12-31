package vn.omnistock.tenancy.internal;

import jakarta.persistence.EntityManager;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.UUID;
import org.hibernate.Session;
import org.hibernate.cfg.MultiTenancySettings;
import org.hibernate.context.spi.CurrentTenantIdentifierResolver;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.hibernate.autoconfigure.HibernatePropertiesCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.orm.jpa.JpaVendorAdapter;
import org.springframework.orm.jpa.vendor.HibernateJpaDialect;
import org.springframework.orm.jpa.vendor.HibernateJpaVendorAdapter;
import org.springframework.transaction.TransactionDefinition;
import vn.omnistock.tenancy.TenantContext;

/** Nối {@link TenantContext} với hai lớp cách ly: Hibernate {@code @TenantId} và RLS. */
@Configuration(proxyBeanMethods = false)
class TenancyConfig {
  @Bean
  HibernatePropertiesCustomizer tenantIdentifier() {
    return properties ->
        properties.put(
            MultiTenancySettings.MULTI_TENANT_IDENTIFIER_RESOLVER, new ContextTenantResolver());
  }

  @Bean
  JpaVendorAdapter jpaVendorAdapter() {
    var dialect = new TenantJpaDialect();
    return new HibernateJpaVendorAdapter() {
      @Override
      public HibernateJpaDialect getJpaDialect() {
        return dialect;
      }
    };
  }

  private static class ContextTenantResolver implements CurrentTenantIdentifierResolver<UUID> {
    private static final UUID NONE = new UUID(0, 0);

    @Override
    public UUID resolveCurrentTenantIdentifier() {
      return TenantContext.current().orElse(NONE);
    }

    /**
     * Chưa chọn cửa hàng thì Hibernate không lọc; RLS vẫn chỉ cho thấy đúng những gì policy cho
     * phép.
     */
    @Override
    public boolean isRoot(UUID tenantId) {
      return NONE.equals(tenantId);
    }

    @Override
    public boolean validateExistingCurrentSessions() {
      return true;
    }
  }

  /**
   * Báo phạm vi dữ liệu cho PostgreSQL ngay sau khi mở transaction. Tham số {@code true} giới hạn
   * giá trị trong transaction, an toàn với connection pool. Không có phạm vi thì không đặt gì, và
   * RLS trả về 0 dòng.
   */
  private static class TenantJpaDialect extends HibernateJpaDialect {
    @Override
    public Object beginTransaction(EntityManager entityManager, TransactionDefinition definition)
        throws SQLException {
      var transaction = super.beginTransaction(entityManager, definition);
      entityManager
          .unwrap(Session.class)
          .doWork(con -> {
            set(con, "app.tenant_id", TenantContext.current().orElse(null));
            set(con, "app.user_id", TenantContext.currentUser().orElse(null));
            set(con, "app.operator_id", TenantContext.currentOperator().orElse(null));
          });
      return transaction;
    }

    private static void set(Connection con, String name, @Nullable UUID value) throws SQLException {
      if (value == null) {
        return;
      }
      try (var statement = con.prepareStatement("select set_config(?, ?, true)")) {
        statement.setString(1, name);
        statement.setString(2, value.toString());
        statement.execute();
      }
    }
  }
}
