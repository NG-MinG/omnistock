-- Logo và thông tin quán (docs/specs/TEN-6).
ALTER TABLE tenant ADD COLUMN logo_id uuid,
  ADD FOREIGN KEY (id, logo_id) REFERENCES photo (tenant_id, id);
ALTER TABLE store
  ADD COLUMN address text CHECK (length(address) BETWEEN 1 AND 200),
  ADD COLUMN phone   text CHECK (length(phone) BETWEEN 8 AND 30);
