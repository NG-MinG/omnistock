-- Ảnh nhân viên (docs/specs/TEN-7).
ALTER TABLE membership ADD COLUMN photo_id uuid,
  ADD FOREIGN KEY (tenant_id, photo_id) REFERENCES photo (tenant_id, id);
