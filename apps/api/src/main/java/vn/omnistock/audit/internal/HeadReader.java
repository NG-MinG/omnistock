package vn.omnistock.audit.internal;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** Tách khỏi {@link AuditAnchor} để transaction đóng lại trước khi gọi kho ngoài. */
@Repository
@RequiredArgsConstructor
class HeadReader {
  private final EntityManager entityManager;

  @Transactional(readOnly = true)
  public List<Head> heads() {
    List<?> rows =
        entityManager
            .createNativeQuery(
                """
                select tenant_id as tenant, seq, encode(hash, 'hex') as hash from audit_heads()\
                """,
                Tuple.class)
            .getResultList();
    return rows.stream()
        .map(Tuple.class::cast)
        .map(t ->
            new Head(
                t.get("tenant", UUID.class), t.get("seq", Long.class), t.get("hash", String.class)))
        .toList();
  }
}
