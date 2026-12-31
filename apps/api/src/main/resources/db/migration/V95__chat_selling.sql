-- Bán qua Facebook, Zalo khi chưa nối Meta, Zalo (docs/specs/CHN-9).
ALTER TABLE web_order
  ADD COLUMN channel    text NOT NULL DEFAULT 'WEB' CHECK (channel IN ('WEB', 'FACEBOOK', 'ZALO')),
  ADD COLUMN created_by uuid, -- nhân viên nhập đơn khách chốt trong tin nhắn; trống: khách tự đặt
  ALTER COLUMN guest_hash DROP NOT NULL,
  ADD CONSTRAINT web_order_origin CHECK ((created_by IS NULL) = (guest_hash IS NOT NULL)),
  ADD CONSTRAINT web_order_typed CHECK (created_by IS NULL OR channel <> 'WEB');

ALTER TABLE web_shop ADD COLUMN appointments boolean NOT NULL DEFAULT false;
GRANT UPDATE (appointments) ON web_shop TO omnistock_app;

ALTER TABLE appointment
  ADD COLUMN guest_hash text, -- trống: nhân viên ghi
  ALTER COLUMN created_by DROP NOT NULL,
  ADD CONSTRAINT appointment_origin CHECK ((created_by IS NULL) = (guest_hash IS NOT NULL));

-- Các CHECK của V63 không đặt tên, nên tìm theo nội dung.
DO $$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
    WHERE conrelid = 'appointment'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%status%' OR pg_get_constraintdef(oid) LIKE '%ended_by%')
  LOOP
    EXECUTE format('ALTER TABLE appointment DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE appointment
  ADD CONSTRAINT appointment_status CHECK (
    status IN ('REQUESTED', 'BOOKED', 'ARRIVED', 'CANCELLED', 'NO_SHOW')),
  ADD CONSTRAINT appointment_ended CHECK (
    (status IN ('REQUESTED', 'BOOKED')) = (ended_at IS NULL)),
  -- Khách tự hủy thì không có người dùng nào.
  ADD CONSTRAINT appointment_ended_by CHECK (
    CASE WHEN ended_at IS NULL THEN ended_by IS NULL
      ELSE ended_by IS NOT NULL OR (guest_hash IS NOT NULL AND reason = 'GUEST_CANCELLED') END),
  ADD CONSTRAINT appointment_reason CHECK ((status = 'CANCELLED') = (reason IS NOT NULL)),
  ADD CONSTRAINT appointment_phone CHECK (
    status IN ('REQUESTED', 'BOOKED') OR phone LIKE '•••%' OR phone IS NULL),
  ADD CONSTRAINT appointment_request CHECK (
    status <> 'REQUESTED' OR (guest_hash IS NOT NULL AND worker_id IS NULL AND phone IS NOT NULL));
CREATE INDEX appointment_guest ON appointment (tenant_id, guest_hash, starts_at)
  WHERE guest_hash IS NOT NULL;
CREATE INDEX appointment_requested ON appointment (tenant_id, store_id, starts_at)
  WHERE status = 'REQUESTED';
