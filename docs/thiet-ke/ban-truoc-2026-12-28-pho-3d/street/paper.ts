import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CustomBlending,
  DstColorFactor,
  Mesh,
  MeshBasicMaterial,
  SRGBColorSpace,
  ZeroFactor,
} from 'three'
import type { Stall } from './stall'

type Sale = readonly [where: string, what: string, price: string]
type Pen = CanvasRenderingContext2D

const face = (size: number, weight: number, stretch = 'condensed') =>
  `${weight} ${stretch} ${size}px "Archivo Variable"`

function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const pen = canvas.getContext('2d')
  if (!pen) throw new Error('Không có canvas 2D')
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return { pen, map }
}

const STEP = 1.9
const ease = (v: number) => 1 - (1 - Math.min(1, Math.max(0, v))) ** 4

/** Màn hình máy bảng và tờ bill ở quầy đầu: đơn mới trượt vào sổ, cùng lúc máy in đẩy ra một dòng. */
export function makeLedger(stall: Stall, sales: readonly Sale[]) {
  const pin = (name: string) => {
    const p = stall.head.pins[name]
    if (!p) throw new Error(`Thiếu ${name}`)
    return p
  }
  const pick = (i: number) => sales[((i % sales.length) + sales.length) % sales.length] as Sale

  const screen = sheet(720, 1000)
  const glass = new BufferGeometry()
  glass.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array(['tl', 'bl', 'tr', 'br'].flatMap((c) => pin(`screen-${c}`))),
      3,
    ),
  )
  glass.setAttribute('uv', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 1, 1, 0]), 2))
  glass.setIndex([0, 1, 2, 2, 1, 3])
  // Màn hình chỉ để lại một phần vệt nắng trên kính, đủ thấy là kính mà chữ vẫn đọc được; mực thì nhân với màu giấy.
  const light = new Mesh(
    glass,
    new MeshBasicMaterial({
      map: screen.map,
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
  )
  light.renderOrder = 2
  stall.group.add(light)

  const [tl, tr, bl] = [pin('bill-tl'), pin('bill-tr'), pin('bill-bl')]
  const across = Math.hypot(tr[0] - tl[0], tr[2] - tl[2])
  const long = Math.round((380 * (tl[1] - bl[1])) / across)
  const bill = sheet(380, long)
  if (stall.paper) {
    stall.paper.material = new MeshBasicMaterial({
      map: bill.map,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: DstColorFactor,
      blendDst: ZeroFactor,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  }

  function drawScreen(c: Pen, whole: number, part: number) {
    c.fillStyle = '#e9ecfa'
    c.fillRect(0, 0, 720, 1000)
    const row = 192
    for (let k = 0; k < 6; k++) {
      const [where, what, price] = pick(whole - k + 1)
      const y = 150 + (k - 1 + part) * row
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.roundRect(26, y, 668, row - 18, 28)
      c.fill()
      const fresh = k === 0 ? 1 : k === 1 ? 1 - part : 0
      if (fresh) {
        c.globalAlpha = fresh
        c.fillStyle = '#bfc6fb'
        c.fill()
        c.globalAlpha = 1
      }
      c.textAlign = 'left'
      c.fillStyle = '#14163a'
      c.font = face(60, 650)
      c.fillText(what, 54, y + 78)
      c.fillStyle = '#4a4f6e'
      c.font = face(46, 480)
      c.fillText(where, 54, y + 138)
      c.textAlign = 'right'
      c.fillStyle = '#323dd1'
      c.font = face(66, 720)
      c.fillText(price, 664, y + 110)
    }
    c.fillStyle = '#e9ecfa'
    c.fillRect(0, 0, 720, 146)
    c.textAlign = 'left'
    c.fillStyle = '#14163a'
    c.font = face(88, 800, 'extra-condensed')
    c.fillText('Sổ hôm nay', 34, 104)
  }

  function drawBill(c: Pen, whole: number, part: number) {
    c.fillStyle = '#fff'
    c.fillRect(0, 0, 380, long)
    const line = 268
    for (let k = 0; k * line < long + line * 2; k++) {
      const [where, what, price] = pick(whole - k + 1)
      const y = long - (k + part) * line
      c.strokeStyle = '#6b6d7c'
      c.lineWidth = 4
      c.setLineDash([12, 8])
      c.beginPath()
      c.moveTo(30, y)
      c.lineTo(350, y)
      c.stroke()
      c.fillStyle = '#24263c'
      c.textAlign = 'left'
      c.font = face(64, 720)
      c.fillText(where, 30, y + 82)
      c.font = face(46, 460)
      c.fillText(what, 30, y + 140)
      c.textAlign = 'right'
      c.font = face(74, 720)
      c.fillText(price, 350, y + 218)
    }
  }

  let last = -1
  return (time: number) => {
    const count = Math.floor(time / STEP) + ease(((time % STEP) - (STEP - 0.8)) / 0.8)
    if (count === last) return
    last = count
    const whole = Math.floor(count)
    drawScreen(screen.pen, whole, count - whole)
    drawBill(bill.pen, whole, count - whole)
    screen.map.needsUpdate = true
    bill.map.needsUpdate = true
  }
}
