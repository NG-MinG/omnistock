-- Hồ sơ đầy đủ (docs/specs/TEN-13). Mọi cột trống được: quầy vẫn chỉ hỏi tên và số điện thoại.
ALTER TABLE customer
  ADD COLUMN email           text CHECK (length(email) <= 254),
  ADD COLUMN birthday        date CHECK (birthday >= '1900-01-01'),
  ADD COLUMN address         text CHECK (length(address) <= 200),
  ADD COLUMN note            text CHECK (length(note) <= 500),
  ADD COLUMN company_name    text CHECK (length(company_name) <= 200),
  ADD COLUMN tax_code        text CHECK (length(tax_code) <= 14),
  ADD COLUMN billing_address text CHECK (length(billing_address) <= 200),
  ADD CONSTRAINT customer_erased_details CHECK (erased_at IS NULL OR
    num_nonnulls(email, birthday, address, note, company_name, tax_code, billing_address) = 0);
GRANT UPDATE (email, birthday, address, note, company_name, tax_code, billing_address)
  ON customer TO omnistock_app;

ALTER TABLE supplier
  ADD COLUMN contact_name text CHECK (length(contact_name) <= 100),
  ADD COLUMN email        text CHECK (length(email) <= 254),
  ADD COLUMN address      text CHECK (length(address) <= 200),
  ADD COLUMN tax_code     text CHECK (length(tax_code) <= 14),
  ADD COLUMN note         text CHECK (length(note) <= 500);
GRANT UPDATE (contact_name, email, address, tax_code, note) ON supplier TO omnistock_app;

ALTER TABLE membership
  ADD COLUMN phone      text CHECK (length(phone) <= 30),
  ADD COLUMN started_on date,
  ADD COLUMN note       text CHECK (length(note) <= 500);

-- Đại lý đã mở quán đọc được ba cột này qua chính sách partner_shops ở V24.
ALTER TABLE tenant
  ADD COLUMN contact_name    text CHECK (length(contact_name) <= 100),
  ADD COLUMN contact_phone   text CHECK (length(contact_phone) <= 30),
  ADD COLUMN contact_address text CHECK (length(contact_address) <= 200);

ALTER TABLE store
  ADD COLUMN receipt_note text CHECK (length(receipt_note) <= 200);
