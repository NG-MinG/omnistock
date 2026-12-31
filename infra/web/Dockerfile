# syntax=docker/dockerfile:1
# Đóng gói apps/admin và apps/storefront. Ngữ cảnh build là thư mục gốc: docker build -f infra/web/Dockerfile .
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
WORKDIR /src
RUN npm install --global pnpm@10.33.4
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin/package.json apps/admin/
COPY apps/storefront/package.json apps/storefront/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @omnistock/admin --filter @omnistock/storefront --filter @omnistock/shared
COPY packages packages
COPY apps/admin apps/admin
COPY apps/storefront apps/storefront
RUN pnpm --filter @omnistock/admin --filter @omnistock/storefront build

FROM nginxinc/nginx-unprivileged:1.31-alpine-slim@sha256:a8cb0f33d51fa107c96fd2bd3a71aaf564ec131e9d2bdf8700944f0ed8b170d7
# Bản vá của Alpine ra sớm hơn image nền; CI chặn nếu còn lỗ hổng đã có bản vá.
USER root
RUN apk upgrade --no-cache
USER 101
COPY infra/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/apps/admin/dist /usr/share/nginx/html/admin
COPY --from=build /src/apps/storefront/dist /usr/share/nginx/html/storefront
ENV NGINX_ENVSUBST_FILTER=^(AUTH|ORDER)_ORIGIN$
EXPOSE 8080 8081
HEALTHCHECK --interval=10s --timeout=3s CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
