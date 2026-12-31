-- Bố cục riêng của mẫu in (docs/specs/PRN-3). Trống: bố cục có sẵn theo paper, hidden.
ALTER TABLE print_template
  ADD COLUMN layout jsonb CHECK (jsonb_typeof(layout) = 'array' AND pg_column_size(layout) <= 65536);
GRANT UPDATE (layout) ON print_template TO omnistock_app;
