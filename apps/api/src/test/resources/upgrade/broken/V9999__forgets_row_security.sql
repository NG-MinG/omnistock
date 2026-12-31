-- Cố ý sai, chỉ UpgradeIT dùng: role sở hữu cũng chịu RLS nên câu này không sửa dòng nào, mà không báo lỗi.
UPDATE stock_batch SET remaining = 0;
