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

/** Cùng font với trang, để màn hình, tờ bill và chữ quanh nó là một. */
const face = (size: number, weight: number) => `${weight} ${size}px "Plus Jakarta Sans Variable"`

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

/** Màn hình máy tính tiền và tờ bill ở quầy đầu: đơn mới trượt vào sổ, cùng lúc máy in đẩy ra một dòng. */
export function makeLedger(stall: Stall, sales: readonly Sale[]) {
  const pin = (name: string) => {
    const p = stall.head.pins[name]
    if (!p) throw new Error(`Thiếu ${name}`)
    return p
  }
  const pick = (i: number) => sales[((i % sales.length) + sales.length) % sales.length] as Sale

  const screen = sheet(1390, 920)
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
      opacity: 0.93,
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

  const day = sales.map((sale) => Number(sale[2].replace('.', '')))
  const total = day.reduce((a, b) => a + b, 0).toLocaleString('vi-VN')
  const most = Math.max(...day)

  /** Trái: tổng tiền trong ngày và mỗi nơi bán một cột. Phải: đơn mới chạy vào. */
  function drawScreen(c: Pen, whole: number, part: number) {
    const slab = (x: number, y: number, w: number, h: number, r: number, color: string) => {
      c.fillStyle = color
      c.beginPath()
      c.roundRect(x, y, w, h, r)
      c.fill()
    }
    c.fillStyle = '#e6e9f8'
    c.fillRect(0, 0, 1390, 920)
    const row = 178
    for (let k = 0; k < 7; k++) {
      const [where, what, price] = pick(whole - k + 1)
      const y = 28 + (k - 1 + part) * row
      slab(528, y, 834, row - 18, 32, '#ffffff')
      if (k < 2) {
        c.globalAlpha = k === 0 ? 1 : 1 - part
        slab(528, y, 834, row - 18, 32, '#c3c9fb')
        c.globalAlpha = 1
      }
      c.textAlign = 'left'
      c.fillStyle = '#14163a'
      c.font = face(50, 600)
      c.fillText(what, 564, y + 74)
      c.fillStyle = '#4a4f6e'
      c.font = face(37, 500)
      c.fillText(where, 564, y + 126)
      c.textAlign = 'right'
      c.fillStyle = '#323dd1'
      c.font = face(56, 600)
      c.fillText(price, 1326, y + 100)
    }
    slab(28, 28, 472, 864, 40, '#323dd1')
    c.textAlign = 'left'
    c.fillStyle = '#fff'
    c.font = face(46, 600)
    c.fillText('Sổ hôm nay', 68, 118)
    c.font = face(98, 600)
    c.fillText(total, 66, 240)
    c.fillStyle = '#d5dafc'
    c.font = face(37, 500)
    c.fillText('6 đơn, 6 nơi bán', 68, 316)
    const lit = ((whole % 6) + 6) % 6
    day.forEach((v, k) => {
      const h = 60 + (330 * v) / most
      slab(68 + k * 67, 852 - h, 53, h, 16, k === lit ? '#ffffff' : '#7f89f2')
    })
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
      c.font = face(50, 600)
      c.fillText(where, 30, y + 82)
      c.font = face(37, 500)
      c.fillText(what, 30, y + 140)
      c.textAlign = 'right'
      c.font = face(58, 600)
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
