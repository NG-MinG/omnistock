-- docs/specs/TEN-4: gói cước. Mỗi lần đóng tiền là một dòng; tenant chép gói đang dùng.
CREATE TABLE plan_term (
  tenant_id   uuid        NOT NULL REFERENCES tenant (id),
  id          uuid        NOT NULL,
  plan_name   text        NOT NULL CHECK (length(plan_name) BETWEEN 1 AND 100),
  ends_on     date        NOT NULL,
  max_stores  int         CHECK (max_stores BETWEEN 1 AND 10000), -- trống là không giới hạn
  max_staff   int         CHECK (max_staff BETWEEN 1 AND 10000),
  paid_amount bigint      NOT NULL CHECK (paid_amount BETWEEN 0 AND 10000000000),
  note        text        CHECK (length(note) BETWEEN 1 AND 500),
  created_by  uuid        NOT NULL,
  created_at  timestamptz NOT NULL,
  voided_by   uuid,
  voided_at   timestamptz,
  void_reason text        CHECK (length(void_reason) BETWEEN 1 AND 500),
  version     int         NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, id),
  CHECK ((voided_at IS NULL) = (voided_by IS NULL) AND (voided_at IS NULL) = (void_reason IS NULL))
);
CREATE INDEX plan_term_latest ON plan_term (tenant_id, created_at DESC);

ALTER TABLE plan_term ENABLE ROW LEVEL SECURITY;
ALTER TABLE plan_term FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON plan_term
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (voided_by, voided_at, void_reason, version) ON plan_term TO omnistock_app;

ALTER TABLE tenant
  ADD COLUMN plan_name    text,
  ADD COLUMN plan_ends_on date,
  ADD COLUMN max_stores   int,
  ADD COLUMN max_staff    int,
  ADD CONSTRAINT tenant_plan CHECK (
    (plan_name IS NULL) = (plan_ends_on IS NULL)
    AND (plan_name IS NOT NULL OR (max_stores IS NULL AND max_staff IS NULL))
    AND (plan_name IS NULL OR kind = 'SHOP'));
