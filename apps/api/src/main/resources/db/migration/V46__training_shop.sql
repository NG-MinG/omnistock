-- docs/specs/TEN-5-tap-huan.md, ADR-0012: quán tập huấn là một tenant riêng chép từ quán thật.
ALTER TABLE tenant
  ADD COLUMN training_of      uuid REFERENCES tenant (id),
  ADD COLUMN training_ends_at timestamptz,
  ADD CONSTRAINT tenant_training CHECK (
    (training_of IS NULL) = (training_ends_at IS NULL)
    AND (training_of IS NULL
      OR (training_of <> id AND kind = 'SHOP' AND partner_id IS NULL AND plan_name IS NULL)));

-- Mỗi quán thật chỉ có một quán tập huấn đang chạy.
CREATE UNIQUE INDEX tenant_training_running ON tenant (training_of) WHERE status = 'ACTIVE';
CREATE INDEX tenant_training_history ON tenant (training_of, created_at)
  WHERE training_of IS NOT NULL;

-- Quán tập huấn mang mã số thuế của quán thật.
ALTER TABLE tenant DROP CONSTRAINT tenant_kind_tax_code;
CREATE UNIQUE INDEX tenant_kind_tax_code ON tenant (kind, tax_code) WHERE training_of IS NULL;

-- NGOẠI LỆ thứ năm của quy tắc tenant: quán thật đọc DÒNG TENANT của quán tập huấn mình tạo.
-- Chỉ SELECT, chỉ bảng này; bán hàng ở quán tập huấn vẫn phải vào đúng quán đó mới thấy.
CREATE POLICY training_shops ON tenant FOR SELECT
  USING (training_of = current_tenant_id());

-- Chép bảng thiết lập. Chạy bằng quyền người gọi nên RLS và GRANT vẫn áp dụng.
CREATE FUNCTION setup_rows(from_table regclass) RETURNS text
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
DECLARE found_rows text;
BEGIN
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(t)), ''[]'')::text FROM %s t
    WHERE tenant_id = current_tenant_id()', from_table) INTO found_rows;
  RETURN found_rows;
END $$;

-- left_empty: các cột không được mang theo, cách nhau dấu phẩy.
CREATE FUNCTION add_setup_rows(to_table regclass, new_rows text, left_empty text) RETURNS bigint
LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE
  names  text;
  vals   text;
  added  bigint;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum),
    string_agg(CASE
      WHEN attname = 'tenant_id' THEN 'current_tenant_id()'
      WHEN attname = ANY (string_to_array(left_empty, ',')) THEN 'NULL'
      ELSE 'r.' || quote_ident(attname) END, ', ' ORDER BY attnum)
  INTO names, vals
  FROM pg_attribute
  WHERE attrelid = to_table AND attnum > 0 AND NOT attisdropped AND attgenerated = '';
  EXECUTE format('INSERT INTO %s (%s) SELECT %s FROM jsonb_populate_recordset(NULL::%s, $1) r',
    to_table, names, vals, to_table) USING new_rows::jsonb;
  GET DIAGNOSTICS added = ROW_COUNT;
  RETURN added;
END $$;
