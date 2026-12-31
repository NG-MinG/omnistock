-- Giá phòng, bàn theo khung giờ (docs/specs/DIN-6).
-- table_time: lịch áp cho tiền giờ, không áp cho món.
ALTER TABLE price_schedule
  ADD COLUMN table_time boolean NOT NULL DEFAULT false,
  ADD CONSTRAINT price_schedule_table_time CHECK (NOT (table_time AND online));

-- Các mốc giá chụp lúc đồng hồ bắt đầu: [{"at": …, "hourlyRate": …}]. Rỗng: luôn là hourly_rate.
-- Không cấp quyền UPDATE cột này.
ALTER TABLE table_clock
  ADD COLUMN rates jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(rates) = 'array');
