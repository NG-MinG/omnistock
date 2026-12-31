#!/bin/sh
# Quét như CI: khóa bị lộ, lỗi cấu hình, lỗ hổng thư viện. Tham số: tên các image cần quét (có thể bỏ).
# Mọi công cụ ghim theo digest; Dependabot không thấy file này nên rà lại mỗi quý.
set -eu
cd "$(dirname "$0")/.."
GITLEAKS=zricethezav/gitleaks:v8.30.1@sha256:c00b6bd0aeb3071cbcb79009cb16a60dd9e0a7c60e2be9ab65d25e6bc8abbb7f
TRIVY=aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
HADOLINT=hadolint/hadolint:v2.17.0-alpine@sha256:4bddb3dfc0f5183dfd32ddd0d63b4371a472b1845dd967aef63bc2cd7a89a480
ACTIONLINT=rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667
in_repo() { docker run --rm -v "$PWD:/repo:ro" -w /repo "$@"; }

echo "== Khóa bị lộ"
in_repo $GITLEAKS dir /repo --no-banner --redact
if [ -d .git ]; then in_repo $GITLEAKS git /repo --no-banner --redact; fi
echo "== Dockerfile, workflow"
in_repo $HADOLINT hadolint apps/api/Dockerfile infra/web/Dockerfile
in_repo $ACTIONLINT .github/workflows/*.yml
echo "== Cấu hình hạ tầng"
trivy() { docker run --rm -v "$PWD:/repo:ro" -v omnistock-trivy:/root/.cache "$@"; }
trivy $TRIVY config --quiet --exit-code 1 --severity HIGH,CRITICAL --skip-dirs '**/target' --skip-dirs '**/node_modules' /repo
for image in "$@"; do
  echo "== Lỗ hổng đã có bản vá trong $image"
  trivy -v /var/run/docker.sock:/var/run/docker.sock $TRIVY image --quiet --scanners vuln --table-mode detailed --exit-code 1 \
    --severity HIGH,CRITICAL --ignore-unfixed "$image"
done
