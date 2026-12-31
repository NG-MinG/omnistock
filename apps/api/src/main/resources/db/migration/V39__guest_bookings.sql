-- Khách tự đặt bàn qua web (docs/specs/DIN-4-khach-tu-dat-ban).
ALTER TABLE web_shop ADD COLUMN booking boolean NOT NULL DEFAULT false;
GRANT UPDATE (booking) ON web_shop TO omnistock_app;

ALTER TABLE table_booking
  ADD COLUMN guest_hash text, -- trống: nhân viên ghi
  ALTER COLUMN created_by DROP NOT NULL,
  ADD CHECK ((created_by IS NULL) = (guest_hash IS NOT NULL));

-- Các CHECK của V37 không đặt tên, nên tìm theo nội dung.
DO $$
DECLARE c text;
BEGIN
  FOR c IN SELECT conname FROM pg_constraint
    WHERE conrelid = 'table_booking'::regclass AND contype = 'c'
      AND (pg_get_constraintdef(oid) LIKE '%status%' OR pg_get_constraintdef(oid) LIKE '%ended_by%')
  LOOP
    EXECUTE format('ALTER TABLE table_booking DROP CONSTRAINT %I', c);
  END LOOP;
END $$;
ALTER TABLE table_booking
  ADD CONSTRAINT table_booking_status CHECK (
    status IN ('REQUESTED', 'BOOKED', 'SEATED', 'CANCELLED', 'NO_SHOW')),
  ADD CONSTRAINT table_booking_ended CHECK (
    (status IN ('REQUESTED', 'BOOKED')) = (ended_at IS NULL)),
  -- Khách tự hủy thì không có người dùng nào.
  ADD CONSTRAINT table_booking_ended_by CHECK (
    CASE WHEN ended_at IS NULL THEN ended_by IS NULL
      ELSE ended_by IS NOT NULL OR (guest_hash IS NOT NULL AND reason = 'GUEST_CANCELLED') END),
  ADD CONSTRAINT table_booking_seated CHECK ((status = 'SEATED') = (session_id IS NOT NULL)),
  ADD CONSTRAINT table_booking_reason CHECK ((status = 'CANCELLED') = (reason IS NOT NULL)),
  ADD CONSTRAINT table_booking_phone CHECK (
    status IN ('REQUESTED', 'BOOKED') OR phone LIKE '•••%' OR phone IS NULL),
  ADD CONSTRAINT table_booking_request CHECK (
    status <> 'REQUESTED' OR (guest_hash IS NOT NULL AND table_id IS NULL AND phone IS NOT NULL));
CREATE INDEX table_booking_guest ON table_booking (tenant_id, guest_hash, starts_at)
  WHERE guest_hash IS NOT NULL;
