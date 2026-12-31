-- CHỈ cho máy cá nhân và test tự động. Production: role do Ansible tạo, mật khẩu từ Infisical.
CREATE ROLE omnistock_owner LOGIN PASSWORD 'local-only' NOSUPERUSER NOBYPASSRLS;
CREATE ROLE omnistock_app   LOGIN PASSWORD 'local-only' NOSUPERUSER NOBYPASSRLS;
ALTER DATABASE omnistock OWNER TO omnistock_owner;
GRANT USAGE ON SCHEMA public TO omnistock_app;
