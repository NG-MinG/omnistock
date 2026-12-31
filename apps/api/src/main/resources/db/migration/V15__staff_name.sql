-- Tên nhân viên do quán đặt (TEN-1, D5). Trống nghĩa là chưa đặt: màn hình dùng phần trước @ của email.
ALTER TABLE membership ADD COLUMN name text CHECK (char_length(name) BETWEEN 1 AND 100);
ALTER TABLE invitation ADD COLUMN name text CHECK (char_length(name) BETWEEN 1 AND 100);
