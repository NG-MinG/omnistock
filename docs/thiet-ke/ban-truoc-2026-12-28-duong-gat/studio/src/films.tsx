import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from 'remotion'
import { DayScreen, NightScreen, Receipt, SCREEN } from './ledger'
import { Pinned, type Pins } from './pin'

export const NIGHT = 135
const full = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const
const plate = (name: string, opacity = 1) => <Img key={name} src={staticFile(`${name}.png`)} style={{ ...full, opacity }} />

/** Tờ bill rộng 380, cao theo đúng tỉ lệ đo được trong ảnh. */
function Bill({ pins, frame }: { pins: Pins; frame: number }) {
  const [tl, tr, bl] = [pins['bill-tl'], pins['bill-tr'], pins['bill-bl']]
  if (!tl || !tr || !bl) throw new Error('Thiếu góc tờ bill')
  const height = Math.round((380 * ((bl[1] ?? 0) - (tl[1] ?? 0))) / ((tr[0] ?? 0) - (tl[0] ?? 0)))
  return (
    <Pinned pins={pins} name="bill" size={[380, height]} blend="multiply">
      <Receipt frame={frame} height={height} />
    </Pinned>
  )
}

/** Ban ngày, đứng yên: ảnh chờ của màn đầu, trước khi cảnh 3D trên trang chạy. */
export function Day({ name, pins }: { name: string; pins: Pins }) {
  return (
    <AbsoluteFill>
      {plate(`${name}-sang`)}
      <Pinned pins={pins} name="screen" size={SCREEN} blend="plus-lighter">
        <DayScreen frame={0} />
      </Pinned>
      <Bill pins={pins} frame={0} />
    </AbsoluteFill>
  )
}

/** Hết ngày: nắng tắt, đèn lên, ca đóng. Chạy một lần rồi dừng ở khung cuối. */
export function Night({ name, pins }: { name: string; pins: Pins }) {
  const frame = useCurrentFrame()
  const dusk = interpolate(frame, [0, 75], [0, 1], {
    extrapolateRight: 'clamp',
    easing: (t) => t * t * (3 - 2 * t),
  })
  return (
    <AbsoluteFill>
      {plate(`${name}-sang`)}
      {plate(`${name}-toi`, dusk)}
      {/* Đèn treo thấp: nửa tường phía trên chìm vào tối, để chữ trắng của trang đọc rõ. */}
      <AbsoluteFill
        style={{ mixBlendMode: 'multiply', opacity: dusk, background: 'linear-gradient(#352a4a 0%, #54404f 28%, #fff 60%)' }}
      />
      <Pinned pins={pins} name="screen" size={SCREEN} blend="plus-lighter">
        <AbsoluteFill style={{ filter: `brightness(${1 - 0.14 * dusk})` }}>
          <NightScreen frame={frame} />
        </AbsoluteFill>
      </Pinned>
      <Bill pins={pins} frame={0} />
    </AbsoluteFill>
  )
}

export function Channels({ pins }: { pins: Pins }) {
  return (
    <AbsoluteFill>
      {plate('channels')}
      <Bill pins={pins} frame={useCurrentFrame()} />
    </AbsoluteFill>
  )
}

export function Share({ pins }: { pins: Pins }) {
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', width: 2000, height: 1200, transformOrigin: '0 0', transform: 'translateY(-90px) scale(0.6)' }}>
        {plate('counter-sang')}
        <Pinned pins={pins} name="screen" size={SCREEN} blend="plus-lighter">
          <DayScreen frame={0} />
        </Pinned>
        <Bill pins={pins} frame={0} />
      </div>
      <div style={{ position: 'absolute', inset: '56px 0 auto', textAlign: 'center', color: '#14163a', fontFamily: '"Archivo Variable"', fontSize: 88, fontWeight: 800, fontStretch: '66%', lineHeight: 1 }}>
        Bán gì, bán ở đâu cũng về một sổ.
      </div>
    </AbsoluteFill>
  )
}
