import { AbsoluteFill } from 'remotion'
import { clamp, countAt, ease, saleAt } from './sales'

const INK = '#14163a'
const BRAND = '#323dd1'
const face = (size: number, weight: number, stretch = '100%') =>
  ({ fontFamily: '"Archivo Variable"', fontSize: size, fontWeight: weight, fontStretch: stretch, lineHeight: 1.15, whiteSpace: 'nowrap' }) as const

export const SCREEN: [number, number] = [1000, 1390]
const ROW = 268
const HEAD = 210

/** Mặt kính máy bảng. Nền hơi tối hơn trắng để không cháy sáng khi cộng với vệt nắng trên kính. */
const Glass = ({ children }: { children: React.ReactNode }) => (
  <AbsoluteFill style={{ background: '#dcdff0', color: INK }}>{children}</AbsoluteFill>
)

export function DayScreen({ frame }: { frame: number }) {
  const count = countAt(frame)
  const whole = Math.floor(count)
  const part = count - whole
  return (
    <Glass>
      {Array.from({ length: 7 }, (_, k) => {
        const sale = saleAt(whole - k + 1)
        return (
          <div
            key={whole - k}
            style={{
              position: 'absolute',
              inset: '0 34px auto',
              height: ROW - 24,
              transform: `translateY(${HEAD + (k - 1 + part) * ROW}px)`,
              borderRadius: 40,
              background: '#f8f9ff',
              display: 'grid',
              gridTemplateColumns: '1fr auto',
              alignItems: 'center',
              padding: '0 40px',
            }}
          >
            {k === 0 || k === 1 ? (
              <div style={{ position: 'absolute', inset: 0, borderRadius: 40, background: '#c3c9fb', opacity: k === 0 ? 1 : 1 - part }} />
            ) : null}
            <div style={{ position: 'relative' }}>
              <div style={face(82, 640, '75%')}>{sale.what}</div>
              <div style={{ ...face(64, 480, '80%'), color: '#4a4f6e' }}>{sale.where}</div>
            </div>
            <div style={{ position: 'relative', color: BRAND, ...face(92, 720, '75%') }}>{sale.price}</div>
          </div>
        )
      })}
      <div style={{ position: 'absolute', inset: '0 0 auto', height: HEAD - 4, background: '#dcdff0', padding: '52px 48px 0', ...face(124, 800, '70%') }}>
        Sổ hôm nay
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
      <svg viewBox="0 0 1000 1390" style={{ position: 'absolute', inset: 0 }}>
        <title>Đóng ca</title>
        <g fill="none" strokeWidth={46} strokeLinecap="round" transform="translate(500 520)">
          <circle r={210} stroke="#b9c0f2" />
          <circle r={210} stroke={BRAND} strokeDasharray={round} strokeDashoffset={round * (1 - shut)} transform="rotate(-90)" opacity={shut > 0 ? 1 : 0} />
          <path d="M-92 6 -24 74 100 -66" stroke={BRAND} strokeWidth={54} strokeLinejoin="round" pathLength={1} strokeDasharray="1.2" strokeDashoffset={1.2 * (1 - done)} opacity={done > 0 ? 1 : 0} />
        </g>
      </svg>
      <div style={{ position: 'absolute', inset: '900px 0 auto', textAlign: 'center' }}>
        <div style={face(132, 800, '70%')}>{done > 0.4 ? 'Đã đóng ca' : 'Đang đóng ca'}</div>
        <div style={{ ...face(76, 480, '80%'), color: '#4a4f6e', marginTop: 14 }}>Sáu đơn, một sổ</div>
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
            <div style={face(66, 720, '70%')}>{sale.where}</div>
            <div style={face(46, 460, '70%')}>{sale.what}</div>
            <div style={{ ...face(74, 720, '75%'), textAlign: 'right' }}>{sale.price}</div>
          </div>
        )
      })}
    </>
  )
}
