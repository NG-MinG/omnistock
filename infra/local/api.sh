#!/usr/bin/env bash
# Chạy API ngầm, đóng terminal vẫn sống: infra/local/api.sh start <lệnh chạy...> | stop | status | logs
# Gọi qua make start, make stop, make restart, make status, make logs. Log và số tiến trình ở .run/.
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
run=$root/.run
log=$run/api.log
pidfile=$run/api.pid
port=${SERVER_PORT:-8080}

healthy() { curl -fs -o /dev/null -m 3 "http://localhost:$port/actuator/health"; }

# Số tiến trình do `start` ghi; số cũ có thể đã thuộc chương trình khác nên phải đối chiếu lệnh.
managed() {
  local pid
  pid=$(cat "$pidfile" 2>/dev/null) || return 1
  ps -o command= -p "$pid" 2>/dev/null | grep -q 'spring-boot:run' && echo "$pid"
}

# API bật bằng cách khác (`make run`, nohup): tìm theo cổng, chỉ nhận đúng ứng dụng của mình.
by_port() {
  local pid
  if command -v lsof >/dev/null; then
    pid=$(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null | head -1) || true
  else
    pid=$(ss -ltnpH "sport = :$port" 2>/dev/null | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2) || true
  fi
  [ -n "$pid" ] || return 1
  ps -ww -o command= -p "$pid" | grep -Eq 'vn\.[a-z]+\.[A-Za-z]+Application' && echo "$pid"
}

not_systemd() {
  if systemctl is-active --quiet omnistock-api 2>/dev/null; then
    echo "API đang do systemd giữ. Dùng: sudo systemctl stop|restart omnistock-api" >&2
    exit 1
  fi
}

start() {
  not_systemd
  if managed >/dev/null || by_port >/dev/null; then
    echo "API đang chạy ở cổng $port. Muốn chạy lại: make restart"
    return
  fi
  if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Cổng $port đang bị chương trình khác dùng." >&2
    exit 1
  fi
  mkdir -p "$run"
  [ ! -f "$log" ] || mv "$log" "$log.old"
  set -m # nhóm tiến trình riêng: Ctrl+C ở đây không tắt API, và `stop` tắt được cả Maven lẫn Java
  nohup "$@" >"$log" 2>&1 </dev/null &
  local pid=$!
  set +m
  echo "$pid" >"$pidfile"
  echo "Đang bật API, lần đầu có thể mất vài phút (bấm Ctrl+C để thôi chờ, API vẫn chạy tiếp)"
  for _ in $(seq 1 300); do
    if ! kill -0 "$pid" 2>/dev/null; then
      rm -f "$pidfile"
      # Cuối log là phần của Maven, nguyên nhân nằm ở trên.
      grep -E '^Caused by|APPLICATION FAILED|^(Description|Action):|COMPILATION ERROR|^\[ERROR\].*\.java:\[' "$log" | cut -c1-300 | tail -n 15 >&2 ||
        tail -n 30 "$log" >&2
      echo "API không bật được. Log đầy đủ: $log" >&2
      exit 1
    fi
    if healthy; then
      echo "API đã chạy: http://localhost:$port"
      return
    fi
    sleep 2
  done
  echo "Sau 10 phút API vẫn chưa sẵn sàng. Xem: make logs" >&2
  exit 1
}

stop() {
  not_systemd
  local pid target
  if pid=$(managed); then
    target=-$pid
  elif pid=$(by_port); then
    target=$pid
  else
    rm -f "$pidfile"
    echo "API không chạy."
    return
  fi
  kill -TERM -- "$target" 2>/dev/null || true
  for _ in $(seq 1 60); do
    if ! kill -0 -- "$target" 2>/dev/null; then
      rm -f "$pidfile"
      echo "Đã tắt API."
      return
    fi
    sleep 1
  done
  echo "Sau 60 giây API vẫn chưa tắt (tiến trình $pid). Xem: make logs" >&2
  exit 1
}

status() {
  if healthy; then
    echo "API: đang chạy, cổng $port"
  elif managed >/dev/null || by_port >/dev/null; then
    echo "API: đang bật hoặc đang lỗi, xem make logs"
  else
    echo "API: không chạy"
  fi
}

case ${1:-} in
  start) shift && start "$@" ;;
  stop) stop ;;
  status) status ;;
  logs) tail -n 100 -f "$log" ;;
  *) echo "Dùng: $0 start <lệnh>|stop|status|logs" >&2 && exit 2 ;;
esac
