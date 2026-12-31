import type { ReactNode } from 'react'

export type Corner = 'tl' | 'tr' | 'br' | 'bl'
type Point = readonly [number, number]
export type Pins = Record<string, number[]>

/** Ma trận chiếu một tấm phẳng rộng w cao h lên bốn góc đo được trong ảnh. */
function toQuad(w: number, h: number, [a, b, c, d]: [Point, Point, Point, Point]) {
  const dx1 = b[0] - c[0]
  const dx2 = d[0] - c[0]
  const dx3 = a[0] - b[0] + c[0] - d[0]
  const dy1 = b[1] - c[1]
  const dy2 = d[1] - c[1]
  const dy3 = a[1] - b[1] + c[1] - d[1]
  const det = dx1 * dy2 - dx2 * dy1
  const g = (dx3 * dy2 - dx2 * dy3) / det
  const k = (dx1 * dy3 - dx3 * dy1) / det
  return `matrix3d(${[
    (b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w,
    (d[0] - a[0] + k * d[0]) / h, (d[1] - a[1] + k * d[1]) / h, 0, k / h,
    0, 0, 1, 0,
    a[0], a[1], 0, 1,
  ].join(',')})`
}

interface Props {
  pins: Pins
  name: 'screen' | 'bill'
  size: [number, number]
  /** Màn hình phát sáng nên cộng vào mặt kính; mực trên giấy thì nhân với màu giấy. */
  blend: 'plus-lighter' | 'multiply'
  children: ReactNode
}

export function Pinned({ pins, name, size: [w, h], blend, children }: Props) {
  const at = (corner: Corner): Point => {
    const p = pins[`${name}-${corner}`]
    if (p?.[0] === undefined || p[1] === undefined) throw new Error(`Thiếu góc ${name}-${corner}`)
    return [p[0], p[1]]
  }
  return (
    <div
      style={{
        position: 'absolute',
        width: w,
        height: h,
        overflow: 'hidden',
        transformOrigin: '0 0',
        transform: toQuad(w, h, [at('tl'), at('tr'), at('br'), at('bl')]),
        mixBlendMode: blend,
      }}
    >
      {children}
    </div>
  )
}
