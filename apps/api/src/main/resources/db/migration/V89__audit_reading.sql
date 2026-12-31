-- Chủ quán đọc nhật ký (docs/specs/RSK-4): tìm nhanh theo ngày và theo người.
-- Bảng, trigger, quyền và cách tính băm giữ nguyên.
CREATE INDEX audit_log_by_time ON audit_log (tenant_id, occurred_at, seq);
CREATE INDEX audit_log_by_actor ON audit_log (tenant_id, actor_id, seq);
