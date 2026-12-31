package vn.omnistock.audit;

import jakarta.persistence.EntityManager;
import jakarta.persistence.Tuple;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

/**
 * Nhật ký chỉ ghi thêm, có chuỗi băm (trigger trong database tính). Ghi cùng transaction với nghiệp
 * vụ: nghiệp vụ hỏng thì nhật ký cũng không có. Không đưa mật khẩu, OTP, token, số thẻ vào payload.
 */
@Repository
@RequiredArgsConstructor
public class AuditLog {
  private final EntityManager entityManager;
  private final JsonMapper json;

  /**
   * Tên các mục khác nhau, để nhật ký nói sửa gì mà không chép dữ liệu cá nhân vào chỗ không xóa
   * được.
   */
  public List<String> changedFields(Object before, Object after) {
    var old = json.valueToTree(before);
    return json.valueToTree(after).properties().stream()
        .filter(p -> !Objects.equals(old.get(p.getKey()), p.getValue()))
        .map(Map.Entry::getKey)
        .toList();
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void record(UUID actorId, String action, Map<String, ?> payload) {
    // Đẩy hết thay đổi nghiệp vụ xuống trước: ghi nhật ký giữ khóa của cả cửa hàng tới lúc commit.
    entityManager.flush();
    entityManager
        .createNativeQuery(
            """
            insert into audit_log (tenant_id, actor_id, action, payload)
            values (current_tenant_id(), cast(:actor as uuid), :action, cast(:payload as jsonb))\
            """)
        .setParameter("actor", actorId)
        .setParameter("action", action)
        .setParameter("payload", json.writeValueAsString(payload))
        .executeUpdate();
  }

  /** Một dòng đã ghi. {@code payload} là JSON gốc, nơi gọi phải lọc trước khi trả ra ngoài. */
  public record Entry(
      long seq, Instant at, @Nullable UUID actorId, String action, String payload) {}

  /** {@code actor}, {@code actions} trống thì lấy tất cả. */
  public record Wanted(
      Instant from, Instant to, @Nullable UUID actor, @Nullable List<String> actions) {}

  /** Mới nhất trước, từ dòng ngay trước {@code before}. */
  @Transactional(propagation = Propagation.MANDATORY, readOnly = true)
  public List<Entry> read(Wanted wanted, @Nullable Long before, int size) {
    // Số thứ tự tăng theo giờ ghi, nên đổi khoảng ngày thành khoảng số để đọc ngược theo khóa
    // chính.
    var sql =
        """
        select seq, occurred_at, actor_id, action, payload::text from audit_log
        where tenant_id = current_tenant_id()
          and seq >= (select l.seq from audit_log l
                      where l.tenant_id = current_tenant_id() and l.occurred_at >= :from
                      order by l.occurred_at, l.seq limit 1)
          and seq <= (select l.seq from audit_log l
                      where l.tenant_id = current_tenant_id() and l.occurred_at < :to
                      order by l.occurred_at desc, l.seq desc limit 1)
        """
            + (before == null ? "" : " and seq < :before")
            + (wanted.actor() == null ? "" : " and actor_id = :actor")
            + (wanted.actions() == null ? "" : " and action in (:actions)")
            + " order by seq desc limit :size";
    var query =
        entityManager
            .createNativeQuery(sql, Tuple.class)
            .setParameter("from", wanted.from())
            .setParameter("to", wanted.to())
            .setParameter("size", size);
    if (before != null) {
      query.setParameter("before", before);
    }
    if (wanted.actor() != null) {
      query.setParameter("actor", wanted.actor());
    }
    if (wanted.actions() != null) {
      query.setParameter("actions", wanted.actions());
    }
    @SuppressWarnings("unchecked")
    List<Tuple> rows = query.getResultList();
    return rows.stream()
        .map(r ->
            new Entry(
                r.get(0, Long.class),
                r.get(1, Instant.class),
                r.get(2, UUID.class),
                r.get(3, String.class),
                r.get(4, String.class)))
        .toList();
  }
}
