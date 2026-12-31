-- Ai làm dịch vụ, hoa hồng (docs/specs/SVC-2).
ALTER TABLE service_worker
  ADD COLUMN commission_percent int NOT NULL DEFAULT 0 CHECK (commission_percent BETWEEN 0 AND 100);
GRANT UPDATE (commission_percent) ON service_worker TO omnistock_app;

-- Tên và mức chụp lúc ghi: đổi mức sau này không đổi đơn cũ.
ALTER TABLE order_line
  ADD COLUMN worker_id uuid,
  ADD COLUMN worker_name text CHECK (length(worker_name) BETWEEN 1 AND 60),
  ADD COLUMN commission_percent int CHECK (commission_percent BETWEEN 0 AND 100),
  ADD CHECK (worker_id IS NULL OR service),
  ADD CHECK ((worker_id IS NULL) = (worker_name IS NULL)),
  ADD CHECK ((worker_id IS NULL) = (commission_percent IS NULL)),
  -- Người làm phải cùng cửa hàng.
  ADD FOREIGN KEY (tenant_id, store_id, worker_id) REFERENCES service_worker (tenant_id, store_id, id);
GRANT UPDATE (worker_id, worker_name, commission_percent) ON order_line TO omnistock_app;
