package vn.omnistock.tenancy;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import java.util.UUID;
import org.hibernate.annotations.TenantId;

/**
 * Gốc của mọi entity thuộc một cửa hàng. Hibernate tự điền và tự lọc {@code tenant_id}; RLS trong
 * database là lớp chặn thứ hai, có hiệu lực cả với SQL viết tay.
 */
@MappedSuperclass
public abstract class TenantEntity {
  @TenantId
  @Column(updatable = false)
  private UUID tenantId;
}
