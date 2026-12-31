# Gõ `make` để xem danh sách lệnh.
.DEFAULT_GOAL := help
COMPOSE := docker compose -f infra/local/compose.yaml
MVN := ./mvnw -B -ntp
# Dự án cần đúng JDK 25; nhiều máy để mặc định bản khác.
JDK25 := $(firstword $(foreach d,$(JAVA_HOME) $(wildcard /opt/homebrew/opt/openjdk@25/libexec/openjdk.jdk/Contents/Home /opt/homebrew/opt/openjdk/libexec/openjdk.jdk/Contents/Home /usr/lib/jvm/*25* $(HOME)/.sdkman/candidates/java/25* $(HOME)/Library/Java/JavaVirtualMachines/*25*/Contents/Home),$(if $(shell grep -s 'JAVA_VERSION="25' $(d)/release),$(d))))
export JAVA_HOME := $(or $(JDK25),$(JAVA_HOME))

.PHONY: help up up-all down run start stop restart update status logs test verify format smoke audit-check load token otp image scan web web-guest web-check web-api e2e preview guide demo db-fresh run-test e2e-aside guide-aside

help: ## Danh sách lệnh
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed -E 's/:.*## /\t/' | expand -t 12

up: ## Bật PostgreSQL, Keycloak, hộp thư thử
	$(COMPOSE) up -d --wait
	@infra/local/vault-bucket.sh

up-all: ## Như up, thêm Grafana xem log, metric, trace
	$(COMPOSE) --profile observability up -d --wait
	@infra/local/vault-bucket.sh

down: ## Tắt, giữ dữ liệu
	$(COMPOSE) --profile observability down

LOCAL_ENV := $(CURDIR)/.env.local
run: ## Chạy API ở localhost:8080 (tài liệu: /swagger-ui.html); khóa riêng đặt ở .env.local
	cd apps/api && ../../infra/local/run-api.sh "$(LOCAL_ENV)" $(MVN) spring-boot:run

start: ## Bật API chạy ngầm, đóng terminal vẫn sống; bật luôn PostgreSQL, Keycloak nếu chưa có
	@$(MAKE) --no-print-directory up
	@cd apps/api && ../../infra/local/api.sh start ../../infra/local/run-api.sh "$(LOCAL_ENV)" $(MVN) spring-boot:run

stop: ## Tắt API; PostgreSQL, Keycloak vẫn chạy (tắt hết: make stop down)
	@infra/local/api.sh stop

restart: ## Tắt rồi bật lại API
	@$(MAKE) --no-print-directory stop
	@$(MAKE) --no-print-directory start

# Mỗi bước một lượt make riêng để dùng ngay Makefile và kịch bản vừa tải về.
update: ## Lấy code mới nhất của nhánh đang đứng rồi chạy lại API
	git pull --ff-only
	@$(MAKE) --no-print-directory restart

status: ## API và các dịch vụ có đang chạy không
	@infra/local/api.sh status
	@$(COMPOSE) ps --format 'table {{.Service}}\t{{.Status}}'

logs: ## Xem log của API chạy ngầm; Ctrl+C để thoát, API vẫn chạy
	@infra/local/api.sh logs

run-test: ## API thứ hai ở localhost:8090, database riêng cho test; chạy cạnh `make run` được
	@infra/local/test-db.sh
	cd apps/api && SERVER_PORT=8090 DB_URL=jdbc:postgresql://localhost:5443/omnistock_test ORDER_ORIGIN=http://localhost:5174 $(FAKE_MAP) $(MVN) spring-boot:run

# Bản đồ giả do test trình duyệt tự mở (apps/admin/e2e/fake-map.ts); không gọi TrackAsia thật.
FAKE_MAP = MAPS_ENDPOINT=http://localhost:8097 MAPS_KEY=local-only MAPS_QUOTE_SECRET=local-only-local-only-local-only-local-only

ASIDE_ENV = ASIDE=1 API_URL=http://localhost:8090 DB_NAME=omnistock_test NODE_OPTIONS=--dns-result-order=ipv4first
e2e-aside: ## e2e trên API của `make run-test`, không đụng quán mẫu và `make web` đang mở; ARGS= để chọn bài
	cd apps/admin && $(ASIDE_ENV) pnpm exec playwright test $(ARGS)

guide-aside: ## guide trên API của `make run-test`; ARGS= để chọn bài
	cd apps/admin && $(ASIDE_ENV) pnpm exec playwright test -c playwright.guide.config.ts $(ARGS)

test: ## Test nhanh, không cần Docker
	cd apps/api && $(MVN) test

verify: ## Mọi kiểm tra như CI: test PostgreSQL thật, độ phủ, định dạng
	cd apps/api && $(MVN) verify

format: ## Tự định dạng code
	cd apps/api && $(MVN) spotless:apply

smoke: ## Đi hết một luồng thật qua Keycloak; cần `make up` và `make run`
	infra/local/smoke.sh

demo: ## Mỗi ngành một cửa hàng mẫu có sẵn bảy ngày bán; cần `make up` và `make run`
	node infra/local/demo.ts

db-fresh: ## Thay database máy dev bằng bản trống, bản cũ được đổi tên chứ không xóa; tắt API trước
	infra/local/fresh-db.sh

audit-check: ## Đối chiếu nhật ký với kho neo; cần `make up` và bản đã build
	@infra/local/audit-check.sh $(ARGS)

load: ## Thử tải 35 giây; cần `make up` và `make run`
	node infra/local/load.mjs

token: ## In token thử: make token U=thu.ngan
	@infra/local/token.sh $(or $(U),chu.quan)

otp: ## In mã hai lớp của tài khoản thử: make otp U=van.hanh
	@node infra/local/otp.ts $(or $(U),chu.quan)

web: ## Chạy web quản trị ở localhost:5173; cần `make up` và `make run`
	pnpm install --frozen-lockfile && pnpm --filter @omnistock/admin dev

web-guest: ## Chạy trang khách đặt hàng ở localhost:5174; mở bằng đường dẫn lấy ở mục Đơn web
	pnpm install --frozen-lockfile && pnpm --filter @omnistock/storefront dev

web-check: ## Kiểm web như CI: định dạng, kiểu, test, build
	pnpm install --frozen-lockfile && pnpm lint && pnpm -r check && pnpm -r test && pnpm -r build

web-api: ## Sinh lại client web từ apps/api/target/openapi.json (có sau `make verify`)
	pnpm --filter @omnistock/admin --filter @omnistock/storefront api

e2e: ## Test web bằng trình duyệt thật; cần `make up` và `make run`
	pnpm --filter @omnistock/admin --filter @omnistock/landing e2e

preview: ## Chụp giao diện với dữ liệu xấu, không cần Docker; ảnh ở apps/admin/preview/anh
	pnpm --filter @omnistock/admin exec playwright test -c playwright.preview.config.ts

guide: ## Chụp lại ảnh cho docs/huong-dan; cần `make up` và `make run`
	pnpm --filter @omnistock/admin exec playwright test -c playwright.guide.config.ts

image: ## Đóng gói image omnistock-api:local, omnistock-web:local
	docker build -t omnistock-api:local apps/api
	docker build -t omnistock-web:local -f infra/web/Dockerfile .

scan: image ## Quét lỗ hổng image, khóa bị lộ, lỗi cấu hình
	infra/scan.sh omnistock-api:local omnistock-web:local
