-- Số ngày được nợ của từng nhà cung cấp (docs/specs/INV-10). Trống: không theo dõi hạn.
ALTER TABLE supplier ADD COLUMN term_days int CHECK (term_days BETWEEN 0 AND 365);
GRANT UPDATE (term_days) ON supplier TO omnistock_app;
