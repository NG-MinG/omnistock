/** Có nên tải thứ nặng (phim, cảnh 3D) không. Không thì trang vẫn đủ ảnh và chữ. */
const link = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } })
  .connection
export const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** Megabit mỗi giây, đo trên tệp nặng nhất trang vừa tải. Lấy từ bộ nhớ đệm thì coi như nhanh. */
function speed() {
  const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  const heaviest = files.sort((a, b) => b.encodedBodySize - a.encodedBodySize)[0]
  // Tệp chưa đổi (304) thì chỉ tải phần đầu, trình duyệt có khi báo cỡ bằng 0: không nói gì về mạng.
  if (!heaviest?.encodedBodySize || heaviest.transferSize < heaviest.encodedBodySize)
    return Number.POSITIVE_INFINITY
  const ms = Math.max(1, heaviest.responseEnd - heaviest.responseStart)
  return (heaviest.encodedBodySize * 8) / 1000 / ms
}

/** Chờ trang tải xong rồi mới chạy, và chỉ khi máy, mạng, người xem đều thuận. */
export function whenAble(run: () => void) {
  if (calm.matches || link?.saveData || (link?.effectiveType ?? '4g') !== '4g') return
  const decide = () => speed() > 2.5 && run()
  if (document.readyState === 'complete') decide()
  else addEventListener('load', () => setTimeout(decide), { once: true })
}
