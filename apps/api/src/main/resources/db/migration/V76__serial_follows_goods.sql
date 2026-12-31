-- Serial theo máy: khách trả máy thì số được thả ra, dồn bill thì số sang bill mới (docs/specs/INV-11).
-- return_id: đang chờ duyệt ở phiếu trả này, hoặc đã được phiếu này thả ra.
ALTER TABLE warranty
  ADD COLUMN return_id uuid,
  ADD FOREIGN KEY (tenant_id, return_id) REFERENCES order_return (tenant_id, id);
CREATE INDEX warranty_return ON warranty (tenant_id, return_id) WHERE return_id IS NOT NULL;
GRANT UPDATE (order_id, return_id) ON warranty TO omnistock_app;
