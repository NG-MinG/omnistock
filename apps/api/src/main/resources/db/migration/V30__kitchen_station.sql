-- Nơi làm món: bếp, bar (docs/specs/DIN-3). Trống là không chia, hiện ở mọi khu.
ALTER TABLE menu_category
  ADD COLUMN station text CHECK (length(station) BETWEEN 1 AND 30);

-- Chụp lúc gọi; không cấp quyền sửa, nên đổi thực đơn không làm món đang nấu chạy sang khu khác.
ALTER TABLE order_line
  ADD COLUMN station text CHECK (length(station) BETWEEN 1 AND 30);
