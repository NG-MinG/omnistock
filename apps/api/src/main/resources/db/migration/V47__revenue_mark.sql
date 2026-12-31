-- Mức doanh thu năm mà chủ quán muốn được nhắc (docs/specs/EIN-5). Mức do quán nhập, không phải của luật.
CREATE TABLE revenue_mark (
  tenant_id   uuid   NOT NULL REFERENCES tenant (id),
  year        int    NOT NULL CHECK (year BETWEEN 2020 AND 2200),
  mark        bigint CHECK (mark > 0),
  sold_before bigint NOT NULL CHECK (sold_before >= 0),
  version     int    NOT NULL,
  PRIMARY KEY (tenant_id, year)
);
ALTER TABLE revenue_mark ENABLE ROW LEVEL SECURITY;
ALTER TABLE revenue_mark FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON revenue_mark
  USING (tenant_id = current_tenant_id()) WITH CHECK (tenant_id = current_tenant_id());
GRANT SELECT, INSERT, UPDATE (mark, sold_before, version) ON revenue_mark TO omnistock_app;
