-- Công thức tích điểm (docs/specs/CRM-6).
-- Mức riêng, đợt nhân chỉ ghi thêm theo revision: bill đang đóng đọc revision nào thì thấy trọn bộ đó.
ALTER TABLE loyalty_program
  ADD COLUMN revision        int    NOT NULL DEFAULT 0 CHECK (revision >= 0),
  ADD COLUMN min_bill        bigint NOT NULL DEFAULT 0 CHECK (min_bill >= 0),
  ADD COLUMN max_points      bigint CHECK (max_points > 0), -- trống: không có trần
  ADD COLUMN min_use         bigint NOT NULL DEFAULT 1000 CHECK (min_use >= 1000 AND min_use % 1000 = 0),
  ADD COLUMN max_use_percent int    NOT NULL DEFAULT 100 CHECK (max_use_percent BETWEEN 1 AND 100),
  -- Quán tập huấn chép nguyên dòng, mang theo id của quán thật; tenant_id đã là khóa chính.
  DROP CONSTRAINT loyalty_program_check;

-- Mức của hạng sang phần nghìn để có 0,1%.
ALTER TABLE loyalty_program NO FORCE ROW LEVEL SECURITY;
UPDATE loyalty_program SET tiers = (
  SELECT jsonb_agg((t.tier - 'percent') || jsonb_build_object('permille', (t.tier ->> 'percent')::int * 10)
    ORDER BY t.place)
  FROM jsonb_array_elements(tiers) WITH ORDINALITY AS t (tier, place));
ALTER TABLE loyalty_program FORCE ROW LEVEL SECURITY;

CREATE TABLE loyalty_rate (
  tenant_id   uuid NOT NULL,
  id          uuid NOT NULL,
  revision    int  NOT NULL,
  item_id     uuid,
  category_id uuid,
  permille    int  NOT NULL CHECK (permille BETWEEN 0 AND 300),
  PRIMARY KEY (tenant_id, id),
  CHECK (num_nonnulls(item_id, category_id) = 1),
  FOREIGN KEY (tenant_id) REFERENCES loyalty_program (tenant_id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);
CREATE UNIQUE INDEX loyalty_rate_item ON loyalty_rate (tenant_id, revision, item_id)
  WHERE item_id IS NOT NULL;
CREATE UNIQUE INDEX loyalty_rate_category ON loyalty_rate (tenant_id, revision, category_id)
  WHERE category_id IS NOT NULL;

CREATE TABLE loyalty_boost (
  tenant_id uuid  NOT NULL,
  id        uuid  NOT NULL,
  revision  int   NOT NULL,
  position  int   NOT NULL,
  name      text  NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  tenths    int   NOT NULL CHECK (tenths IN (15, 20, 30, 50)), -- 15 là nhân 1,5
  starts_on date  NOT NULL,
  ends_on   date  NOT NULL,
  from_time time,
  to_time   time,
  days      int[] NOT NULL CHECK (cardinality(days) BETWEEN 1 AND 7),
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, revision, position),
  CHECK (ends_on >= starts_on AND ends_on - starts_on < 92),
  CHECK ((from_time IS NULL) = (to_time IS NULL)),
  FOREIGN KEY (tenant_id) REFERENCES loyalty_program (tenant_id)
);

-- Không có dòng nào: mọi cửa hàng.
CREATE TABLE loyalty_boost_store (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  boost_id  uuid NOT NULL,
  store_id  uuid NOT NULL,
  PRIMARY KEY (tenant_id, boost_id, store_id),
  FOREIGN KEY (tenant_id, boost_id) REFERENCES loyalty_boost (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);

-- Bill mới chụp công thức theo từng món ở point_entry_line; percent chỉ còn ở bill cũ.
ALTER TABLE point_entry
  ADD COLUMN min_bill   bigint CHECK (min_bill >= 0),
  ADD COLUMN max_points bigint CHECK (max_points > 0),
  DROP CONSTRAINT point_entry_check1,
  ADD CONSTRAINT point_entry_rate CHECK (CASE WHEN kind = 'EARNED'
    THEN num_nonnulls(percent, min_bill) = 1 ELSE num_nonnulls(percent, min_bill) = 0 END),
  ADD CONSTRAINT point_entry_cap CHECK (max_points IS NULL OR min_bill IS NOT NULL);

CREATE TABLE point_entry_line (
  tenant_id  uuid   NOT NULL,
  id         uuid   NOT NULL,
  entry_id   bigint NOT NULL,
  position   int    NOT NULL,
  item_id    uuid   NOT NULL,
  name       text   NOT NULL,
  paid       bigint NOT NULL CHECK (paid > 0),
  permille   int    NOT NULL CHECK (permille BETWEEN 0 AND 300),
  basis      text   NOT NULL CHECK (basis IN ('TIER', 'ITEM', 'CATEGORY')),
  tenths     int    NOT NULL CHECK (tenths BETWEEN 10 AND 50),
  boost_name text,
  PRIMARY KEY (tenant_id, id),
  UNIQUE (tenant_id, entry_id, item_id),
  CHECK ((tenths > 10) = (boost_name IS NOT NULL)),
  FOREIGN KEY (tenant_id, entry_id) REFERENCES point_entry (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id) REFERENCES menu_item (tenant_id, id)
);

-- Điểm trả được nhiều nhất bao nhiêu phần trăm tiền món, chụp lúc dùng; trống: không giới hạn.
ALTER TABLE order_discount
  ADD COLUMN bill_percent int CHECK (bill_percent BETWEEN 1 AND 100),
  ADD CONSTRAINT order_discount_bill_percent CHECK (bill_percent IS NULL OR kind = 'POINTS');

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['loyalty_rate', 'loyalty_boost', 'loyalty_boost_store', 'point_entry_line'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;
GRANT UPDATE (revision, min_bill, max_points, min_use, max_use_percent) ON loyalty_program TO omnistock_app;
-- không UPDATE/DELETE: công thức cũ và phần chụp của bill giữ nguyên
GRANT SELECT, INSERT ON loyalty_rate, loyalty_boost, loyalty_boost_store, point_entry_line TO omnistock_app;
