-- Khóa lạc quan (@Version) cho mọi bảng sửa được.
ALTER TABLE tenant     ADD COLUMN version int NOT NULL DEFAULT 0;
ALTER TABLE store      ADD COLUMN version int NOT NULL DEFAULT 0;
ALTER TABLE membership ADD COLUMN version int NOT NULL DEFAULT 0;
ALTER TABLE invitation ADD COLUMN version int NOT NULL DEFAULT 0;
-- Hibernate không ghi tenant_id vào bảng tập con (@ElementCollection), nên database tự điền.
ALTER TABLE membership_store ALTER COLUMN tenant_id SET DEFAULT current_tenant_id();
ALTER TABLE invitation_store ALTER COLUMN tenant_id SET DEFAULT current_tenant_id();

-- Thực đơn dùng chung cho cả quán; giá riêng và tình trạng hết theo cửa hàng (docs/specs/CAT-2).
-- Không xóa món, nhóm, tùy chọn: đơn cũ còn trỏ tới.
CREATE TABLE menu_category (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  position   int         NOT NULL,
  active     boolean     NOT NULL,
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id)
);

CREATE TABLE option_group (
  tenant_id  uuid        NOT NULL REFERENCES tenant (id),
  id         uuid        NOT NULL,
  name       text        NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  min_select int         NOT NULL CHECK (min_select >= 0),
  max_select int         NOT NULL CHECK (max_select >= greatest(min_select, 1)),
  updated_at timestamptz NOT NULL,
  version    int         NOT NULL,
  PRIMARY KEY (tenant_id, id)
);

CREATE TABLE menu_option (
  tenant_id uuid    NOT NULL,
  id        uuid    NOT NULL,
  group_id  uuid    NOT NULL,
  name      text    NOT NULL CHECK (length(name) BETWEEN 1 AND 100),
  price     bigint  NOT NULL CHECK (price BETWEEN 0 AND 1000000000),
  position  int     NOT NULL,
  active    boolean NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, group_id) REFERENCES option_group (tenant_id, id)
);
CREATE INDEX menu_option_group ON menu_option (tenant_id, group_id);

CREATE TABLE menu_item (
  tenant_id   uuid        NOT NULL,
  id          uuid        NOT NULL,
  category_id uuid        NOT NULL,
  name        text        NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  description text        CHECK (length(description) <= 500),
  price       bigint      NOT NULL CHECK (price BETWEEN 0 AND 1000000000), -- giá chung
  position    int         NOT NULL,
  active      boolean     NOT NULL,
  updated_at  timestamptz NOT NULL,
  version     int         NOT NULL,
  PRIMARY KEY (tenant_id, id),
  FOREIGN KEY (tenant_id, category_id) REFERENCES menu_category (tenant_id, id)
);

CREATE TABLE menu_item_option_group (
  tenant_id uuid NOT NULL DEFAULT current_tenant_id(),
  item_id   uuid NOT NULL,
  group_id  uuid NOT NULL,
  position  int  NOT NULL,
  PRIMARY KEY (tenant_id, item_id, position),
  -- Kiểm lúc commit: đổi thứ tự hai nhóm sẽ trùng tạm thời giữa chừng.
  UNIQUE (tenant_id, item_id, group_id) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (tenant_id, item_id)  REFERENCES menu_item (tenant_id, id),
  FOREIGN KEY (tenant_id, group_id) REFERENCES option_group (tenant_id, id)
);

-- Phần riêng của từng cửa hàng. Không có dòng = theo giá chung và còn hàng.
CREATE TABLE store_item (
  tenant_id uuid    NOT NULL,
  store_id  uuid    NOT NULL,
  item_id   uuid    NOT NULL,
  price     bigint  CHECK (price BETWEEN 0 AND 1000000000), -- NULL = theo giá chung
  sold_out  boolean NOT NULL,
  version   int     NOT NULL,
  PRIMARY KEY (tenant_id, store_id, item_id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, item_id)  REFERENCES menu_item (tenant_id, id)
);
CREATE TABLE store_option (
  tenant_id uuid    NOT NULL,
  store_id  uuid    NOT NULL,
  option_id uuid    NOT NULL,
  sold_out  boolean NOT NULL,
  version   int     NOT NULL,
  PRIMARY KEY (tenant_id, store_id, option_id),
  FOREIGN KEY (tenant_id, store_id)  REFERENCES store (tenant_id, id),
  FOREIGN KEY (tenant_id, option_id) REFERENCES menu_option (tenant_id, id)
);

-- Lịch sử giá, chỉ ghi thêm. store_id NULL = giá chung. price NULL = bỏ giá riêng.
CREATE TABLE menu_price_change (
  tenant_id  uuid        NOT NULL,
  id         bigint      NOT NULL GENERATED ALWAYS AS IDENTITY,
  item_id    uuid        NOT NULL,
  store_id   uuid,
  price      bigint      CHECK (price BETWEEN 0 AND 1000000000),
  changed_by uuid        NOT NULL,
  changed_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, id),
  CHECK (store_id IS NOT NULL OR price IS NOT NULL),
  FOREIGN KEY (tenant_id, item_id)  REFERENCES menu_item (tenant_id, id),
  FOREIGN KEY (tenant_id, store_id) REFERENCES store (tenant_id, id)
);
CREATE INDEX menu_price_change_item ON menu_price_change (tenant_id, item_id, id DESC);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['menu_category', 'option_group', 'menu_option', 'menu_item',
      'menu_item_option_group', 'store_item', 'store_option', 'menu_price_change'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I
      USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id())', t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON menu_category, option_group, menu_option, menu_item,
  store_item, store_option TO omnistock_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON menu_item_option_group TO omnistock_app;
GRANT SELECT, INSERT ON menu_price_change TO omnistock_app; -- không UPDATE/DELETE
