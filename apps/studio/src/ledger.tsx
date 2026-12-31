import { AbsoluteFill } from 'remotion'
import { clamp, countAt, ease, saleAt } from './sales'

const INK = '#14163a'
const BRAND = '#323dd1'
const face = (size: number, weight: number) =>
  ({ fontFamily: '"Plus Jakarta Sans Variable"', fontSize: size, fontWeight: weight, lineHeight: 1.15, whiteSpace: 'nowrap' }) as const

export const SCREEN: [number, number] = [1390, 920]
const ROW = 178
const amount = (price: string) => Number(price.replace('.', ''))

/** Mặt kính máy tính tiền. Nền hơi tối hơn trắng để không cháy sáng khi cộng với vệt nắng trên kính. */
const Glass = ({ children }: { children: React.ReactNode }) => (
  <AbsoluteFill style={{ background: '#e6e9f8', color: INK }}>{children}</AbsoluteFill>
)

/** Trái: tổng tiền trong ngày và mỗi nơi bán một cột. Phải: đơn mới chạy vào. Vẽ giống `paper.ts` của trang. */
export function DayScreen({ frame }: { frame: number }) {
  const count = countAt(frame)
  const whole = Math.floor(count)
  const part = count - whole
  const day = Array.from({ length: 6 }, (_, k) => amount(saleAt(k).price))
  const total = day.reduce((a, b) => a + b, 0)
  const top = Math.max(...day)
  return (
    <Glass>
      {Array.from({ length: 7 }, (_, k) => {
        const sale = saleAt(whole - k + 1)
        return (
          <div
            key={whole - k}
            style={{ position: 'absolute', left: 528, width: 834, height: ROW - 18, transform: `translateY(${28 + (k - 1 + part) * ROW}px)`, borderRadius: 32, background: '#fff', overflow: 'hidden' }}
          >
            {k < 2 ? <AbsoluteFill style={{ background: '#c3c9fb', opacity: k === 0 ? 1 : 1 - part }} /> : null}
            <div style={{ position: 'absolute', left: 36, top: 27, ...face(50, 600) }}>{sale.what}</div>
            <div style={{ position: 'absolute', left: 36, top: 90, ...face(37, 500), color: '#4a4f6e' }}>{sale.where}</div>
            <div style={{ position: 'absolute', right: 36, top: 48, color: BRAND, ...face(56, 600) }}>{sale.price}</div>
          </div>
        )
      })}
      <div style={{ position: 'absolute', left: 28, top: 28, width: 472, height: 864, borderRadius: 40, background: BRAND, color: '#fff' }}>
        <div style={{ position: 'absolute', left: 40, top: 40, ...face(46, 600) }}>Sổ hôm nay</div>
        <div style={{ position: 'absolute', left: 38, top: 120, ...face(98, 600) }}>{total.toLocaleString('vi-VN')}</div>
        <div style={{ position: 'absolute', left: 40, top: 252, ...face(37, 500), color: '#d5dafc' }}>6 đơn, 6 nơi bán</div>
        {day.map((v, k) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: thứ tự cố định
            key={k}
            style={{ position: 'absolute', left: 40 + k * 67, bottom: 40, width: 53, height: 60 + (330 * v) / top, borderRadius: 16, background: k === ((whole % 6) + 6) % 6 ? '#fff' : '#7f89f2' }}
          />
        ))}
      </div>
    </Glass>
  )
}

/** Buổi tối: vòng tròn khép dần rồi hiện dấu kiểm. */
export function NightScreen({ frame }: { frame: number }) {
  const shut = clamp((frame - 20) / 62)
  const done = ease((frame - 84) / 22)
  const round = 2 * Math.PI * 210
  return (
    <Glass>
      <svg viewBox="0 0 1390 920" style={{ position: 'absolute', inset: 0 }}>
        <title>Đóng ca</title>
        <g fill="none" strokeWidth={46} strokeLinecap="round" transform="translate(695 330) scale(.92)">
          <circle r={210} stroke="#b9c0f2" />
          <circle r={210} stroke={BRAND} strokeDasharray={round} strokeDashoffset={round * (1 - shut)} transform="rotate(-90)" opacity={shut > 0 ? 1 : 0} />
          <path d="M-92 6 -24 74 100 -66" stroke={BRAND} strokeWidth={54} strokeLinejoin="round" pathLength={1} strokeDasharray="1.2" strokeDashoffset={1.2 * (1 - done)} opacity={done > 0 ? 1 : 0} />
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: '590px 0 auto', textAlign: 'center' }}>
        <div style={face(98, 600)}>{done > 0.4 ? 'Đã đóng ca' : 'Đang đóng ca'}</div>
        <div style={{ ...face(58, 500), color: '#4a4f6e', marginTop: 14 }}>Sáu đơn, một sổ</div>
      </div>
    </Glass>
  )
}

const LINE = 268
/** Tờ bill: máy in đẩy giấy từ dưới lên, nên dòng mới nằm sát khe giấy. */
export function Receipt({ frame, height }: { frame: number; height: number }) {
  const count = countAt(frame)
  const whole = Math.floor(count)
  const part = count - whole
  return (
    <>
      {Array.from({ length: Math.ceil(height / LINE) + 2 }, (_, k) => {
        const sale = saleAt(whole - k + 1)
        return (
          <div
            key={whole - k}
            style={{ position: 'absolute', left: 30, right: 30, top: height, height: LINE, transform: `translateY(${-(k + part) * LINE}px)`, borderTop: '4px dashed #6b6d7c', color: '#24263c', paddingTop: 24 }}
          >
            <div style={face(50, 600)}>{sale.where}</div>
            <div style={{ ...face(37, 500), marginTop: 6 }}>{sale.what}</div>
            <div style={{ ...face(58, 600), marginTop: 6, textAlign: 'right' }}>{sale.price}</div>
          </div>
        )
      })}
    </>
  )
}
