-- Nguyên liệu nào cửa hàng có ghi sổ (docs/specs/INV-9, quy tắc 2). Hỏi mỗi lần khách mở thực đơn,
-- mà sổ kho phần lớn là dòng bán.
CREATE INDEX stock_entry_known ON stock_entry (tenant_id, store_id, stock_item_id)
  WHERE kind IN ('RECEIVED', 'COUNTED', 'TRANSFERRED_IN');
