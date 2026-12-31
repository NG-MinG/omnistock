import {
  Color,
  Matrix4,
  type Mesh,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
} from 'three'
import { dust, steam, tune } from './air'
import { play, smooth } from './motion'
import { makeLedger } from './paper'
import { makeSign, type Sign } from './sign'
import { type Head, loadStall, type Stall } from './stall'

const names = ['counter', 'grocery', 'noodle', 'cafe', 'fashion', 'cosmetics', 'salon'] as const
const sales = [
  ['Shopee', 'Áo thun cỡ M', '189.000'],
  ['Bàn 5', '2 bún bò Huế', '110.000'],
  ['Tại quầy', 'Mì, nước suối', '64.000'],
  ['Facebook', 'Kem chống nắng', '245.000'],
  ['GrabFood', '3 cà phê sữa', '87.000'],
  ['Zalo', 'Cắt, gội', '120.000'],
] as const
/** Mép trái, mép phải từng tiệm, trùng SPANS trong bake.py: phải biết trước khi tải xong để xếp chỗ. */
const spans: Record<string, [number, number]> = {
  counter: [-1.3, 1.3],
  grocery: [-1.75, 1],
  noodle: [-1.1, 0.65],
  cafe: [-1.1, 0.65],
  fashion: [-1.5, 0.85],
  cosmetics: [-1.15, 0.7],
  salon: [-4.2, 2.6],
}
/** Khoảng dưới, trên của tường (trùng SPANS), mặt tường, và chữ sơn trắng hay mực. */
const paint: Record<string, { low: number; high: number; z: number; white: boolean }> = {
  grocery: { low: -1, high: 1.9, z: -0.385, white: false },
  noodle: { low: -1, high: 1.3, z: -0.385, white: true },
  cafe: { low: -1, high: 1.3, z: -0.385, white: false },
  fashion: { low: -1, high: 1.7, z: -0.385, white: false },
  cosmetics: { low: -1, high: 1.35, z: -0.385, white: false },
  salon: { low: 0, high: 5.4, z: -1.2, white: true },
}
/** Nhãn bám theo món lúc đang bay: phần mềm ghi gì về món đó. Số là ví dụ. */
const tags: Record<string, [who: string, what: string, note: string][]> = {
  grocery: [
    ['apple', 'Táo', '1,2 kg, 54.000'],
    ['milk-1', 'Sữa tươi', 'hạn còn 9 ngày'],
    ['lemon-3', 'Chanh', 'giá sỉ từ 5 kg'],
  ],
  noodle: [
    ['beef-3', 'Thịt bò', 'kho −90 g'],
    ['bun', 'Bún', 'kho −150 g'],
    ['chili-1', 'Ớt', 'khách dặn: ít cay'],
  ],
  cafe: [
    ['lid', 'Phin sữa', 'giờ vàng 19.000'],
    ['ice-3', 'Đá', 'ít đá'],
    ['croissant', 'Bánh sừng bò', 'còn 6'],
  ],
  fashion: [
    ['glasses', 'Kính tròn', 'còn 3'],
    ['shirt-3', 'Áo thun đỏ, cỡ M', 'còn 12'],
    ['bag', 'Đơn Shopee', 'chờ giao'],
  ],
  cosmetics: [
    ['press-0', 'Dưỡng thể', 'còn 18'],
    ['cap-1', 'Serum', 'lô 07, hạn 03/2027'],
    ['jarlid-1', 'Kem dưỡng', 'tích 24 điểm'],
  ],
  salon: [
    ['head', 'Cắt, gội', 'hẹn 15:00'],
    ['pump-1', 'Dầu gội', 'chung một bill'],
  ],
}
const PIER = 0.07
/** Sàn tiệm tóc thấp hơn mặt quầy các tiệm kia. */
const SALON_FLOOR = -0.78

/** Vùng nhìn trên mặt phẳng cách máy quay 1 mét. */
interface Frame {
  x: number
  y: number
  h: number
}
interface View {
  eye: Vector3
  turn: Quaternion
  frame: Frame
  far: number
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Khung của từng tiệm: màn ngang thì món hàng nằm bên phải chữ, màn dọc thì nằm dưới chữ. */
function framing(name: string, head: Head, aspect: number): Frame {
  if (name === 'counter') {
    if (aspect >= 1) {
      // Trùng cách ảnh tĩnh được cắt: phủ kín, bám đáy.
      const h = Math.min(head.tall, head.wide / aspect)
      return { x: 0, y: -(head.tall - h) / 2, h }
    }
    const h = Math.max(0.4, 0.21 / aspect)
    return { x: 0.005, y: -0.19 + h / 2, h }
  }
  if (aspect >= 1.15) {
    const h = Math.max(head.tall, (head.wide * 0.98) / (0.6 * aspect))
    // Tiệm tóc lệch thêm để tên nghề không đè lên mặt gương sáng.
    return { x: (name === 'salon' ? -0.19 : -0.135) * h * aspect, y: 0, h }
  }
  const h = (head.wide * 0.98) / aspect
  return { x: 0, y: Math.max(0, h * 0.5 - head.tall * 0.5), h }
}

export async function open(street: HTMLElement) {
  const [box, helm] = street.querySelectorAll<HTMLElement>('.stage')
  const canvas = box?.querySelector('canvas')
  const hold = helm?.querySelector<HTMLButtonElement>('.hold')
  if (!box || !helm || !canvas || !hold) throw new Error('Thiếu khung cảnh 3D')
  const panels = [...street.querySelectorAll<HTMLElement>('[data-stall]')]
  const lines = [...helm.querySelectorAll<HTMLElement>('.tape li')]
  const tape = helm.querySelector('.tape')
  const board = helm.querySelector<HTMLElement>('.tags')
  const jumps = [...helm.querySelectorAll<HTMLAnchorElement>('.jump a')]

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 2200
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  camera.matrixAutoUpdate = true

  // ---------- xếp các tiệm liền nhau ----------
  const shift: number[] = []
  let edge = 0
  for (const name of names) {
    const [l, r] = spans[name] ?? [0, 0]
    shift.push(edge - l)
    edge += r - l + PIER
  }
  const stalls: (Stall | undefined)[] = names.map(() => undefined)
  const arrived = names.map(() => Number.NaN)
  /** Mức bay đang có của từng tiệm; đi theo tay cuộn nhưng trễ một nhịp cho có sức nặng. */
  const level = names.map((_, i): number => (i ? 1 : 0))
  const walls = panels.map((p) => new Color(getComputedStyle(p).getPropertyValue('--wall').trim()))
  const steams: Mesh[] = []
  const motes = dust(innerWidth < 700 ? 60 : 130)
  scene.add(motes)

  const signs: (Sign | undefined)[] = []
  const notes = names.map((name) =>
    (tags[name] ?? []).map(([who, what, note]) => {
      const el = document.createElement('p')
      const b = document.createElement('b')
      b.textContent = what
      const slip = document.createElement('span')
      slip.append(b, note)
      el.append(slip)
      el.hidden = true
      board?.append(el)
      return { who, el, wide: 0 }
    }),
  )
  let ledger: ((time: number) => void) | undefined
  async function bring(i: number) {
    const name = names[i]
    if (!name) return
    const stall = await loadStall(name, small, sharp)
    stall.group.position.set(shift[i] ?? 0, name === 'salon' ? SALON_FLOOR : 0, 0)
    if (name === 'counter') ledger = makeLedger(stall, sales)
    if (name === 'noodle' || name === 'cafe') {
      const cloud = name === 'noodle' ? steam(0.17, 0.24) : steam(0.075, 0.13)
      cloud.position.set(
        ...((name === 'noodle' ? [0, 0.085, 0.05] : [-0.03, 0.155, 0.08]) as [
          number,
          number,
          number,
        ]),
      )
      steams.push(cloud)
      stall.group.add(cloud)
    }
    const wall = paint[name]
    const title = panels[i]?.querySelector('h2')?.textContent
    if (wall && title) {
      const find = (tail: string) => stall.textures.find((t) => sourceOf(t).includes(tail))
      const [day, air] = [find('-wall'), find('-wall-air')]
      if (day) {
        const sign = makeSign(title, wall.white, day, air)
        signs[i] = sign
        stall.group.add(sign.mesh)
      }
    }
    // Đẩy bề mặt lên card đồ họa ngay lúc rảnh, để lúc máy quay tới không khựng.
    // Mỗi khung hình một ảnh: đẩy cả loạt thì trang đang cuộn bị khựng.
    for (const t of stall.textures) {
      renderer.initTexture(t)
      await new Promise(requestAnimationFrame)
    }
    play(stall, i === 0 ? 0 : 1, 0)
    scene.add(stall.group)
    stalls[i] = stall
  }

  // ---------- máy quay ----------
  const views: (View | undefined)[] = []
  const up = new Vector3(0, 1, 0)
  let aspect = 1
  function measure() {
    const { clientWidth: w, clientHeight: h } = box as HTMLElement
    aspect = w / h
    renderer.setSize(w, h, false)
    stalls.forEach((stall, i) => {
      if (!stall) return
      const eye = new Vector3(...stall.head.eye).add(stall.group.position)
      const ahead = new Vector3(...stall.head.look)
      const turn = new Quaternion().setFromRotationMatrix(
        new Matrix4().lookAt(new Vector3(), ahead, up),
      )
      views[i] = {
        eye,
        turn,
        frame: framing(stall.name, stall.head, aspect),
        far: Math.abs(stall.head.eye[2]),
      }
      hang(i, stall)
    })
  }

  /** Đặt chữ lên tường đúng chỗ tên nghề đứng trong trang, nhìn từ chỗ máy quay dừng. */
  function hang(i: number, stall: Stall) {
    const [sign, wall, view, span] = [signs[i], paint[stall.name], views[i], spans[stall.name]]
    const h2 = panels[i]?.querySelector<HTMLElement>('h2')
    if (!sign || !wall || !view || !span || !h2) return
    const work = h2.parentElement as HTMLElement
    const pad = Number.parseFloat(getComputedStyle(work).paddingTop)
    const size = Number.parseFloat(getComputedStyle(h2).fontSize)
    const { clientWidth: w, clientHeight: h } = box as HTMLElement
    let left = h2.getBoundingClientRect().left
    // Chữ trên canvas cỡ 300, chân chữ ở 330, lề trái 20.
    const k = size / 300
    const spot = (px: number, py: number) => {
      const { x, y, h: tall } = view.frame
      const ray = new Vector3(
        x + (px / w - 0.5) * tall * aspect,
        y + (0.5 - py / h) * tall,
        -1,
      ).applyQuaternion(view.turn)
      const eye = stall.head.eye
      const far = (wall.z - eye[2]) / ray.z
      return [eye[0] + ray.x * far, eye[1] + ray.y * far] as const
    }
    const base = pad + size * 0.86
    // Tường nhìn chếch thì đầu chữ ngả ra ngoài; lùi vào để cả chữ không lọt mép trái.
    const [topX, topY] = spot(left, base - size * 0.75)
    const [footX, footY] = spot(left, base)
    if (topX > footX) left += ((topX - footX) / Math.abs(topY - footY)) * size * 0.75
    let [x0, y0] = spot(left, base)
    let [x1, y1] = spot(left + (sign.wide - 40) * k, base)
    const unit = Math.hypot(x1 - x0, y1 - y0) / (sign.wide - 40)
    // Mặt quầy cao 0 áp vào tường: chân chữ phải nằm hẳn phía trên, kể cả đuôi chữ Q, g, p.
    const lift = Math.max(0, 75 * unit - y0)
    y0 += lift
    y1 += lift
    // Máy quay nhìn chếch, nên chữ được kẻ chếch lại một chút để vào khung thì ngay hàng.
    const lean = Math.atan2(y1 - y0, x1 - x0)
    const [wide, tall] = [sign.wide * unit, sign.tall * unit]
    const [dx, dy] = [wide / 2 - 20 * unit, tall / 2 - 110 * unit]
    const { mesh } = sign
    mesh.scale.set(wide, tall, 1)
    mesh.rotation.z = lean
    mesh.position.set(
      x0 + dx * Math.cos(lean) - dy * Math.sin(lean),
      y0 + dx * Math.sin(lean) + dy * Math.cos(lean),
      wall.z + 0.0015,
    )
    mesh.updateMatrix()
    const [l, r] = span
    tune(mesh, 'place', mesh.matrix.clone())
    tune(mesh, 'low', [l, wall.low])
    tune(mesh, 'size', [r - l, wall.high - wall.low])
  }

  let pointerX = 0
  let pointerY = 0
  let leanX = 0
  let leanY = 0
  addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType !== 'mouse') return
      pointerX = e.clientX / innerWidth - 0.5
      pointerY = e.clientY / innerHeight - 0.5
    },
    { passive: true },
  )
  // Bấm vào chỗ trống trên quầy thì món hàng của tiệm đó diễn lại.
  street.addEventListener('click', (e) => {
    if ((e.target as Element).closest('a, button')) return
    if (!Number.isNaN(arrived[near] ?? Number.NaN)) arrived[near] = clock
  })

  /** Vị trí trên dãy phố theo chỗ đang cuộn: 0 là quầy đầu, 6 là tiệm tóc; phần lẻ là đang đi giữa hai tiệm. */
  function whereabouts() {
    const middle = innerHeight / 2
    const centres = panels.map((p) => {
      const r = p.getBoundingClientRect()
      return r.top + r.height / 2
    })
    let i = 0
    while (i < centres.length - 2 && (centres[i + 1] ?? 0) < middle) i++
    const a = centres[i] ?? 0
    const b = centres[i + 1] ?? 1
    return i + Math.min(1, Math.max(0, (middle - a) / (b - a)))
  }

  let near = 0
  let marked = -1
  let clock = 0
  let at = whereabouts()
  const eye = new Vector3()
  const behind = new Color()
  const spot3 = new Vector3()

  function draw(step: number) {
    clock += step
    const target = whereabouts()
    // Trượt theo tay cuộn một nhịp cho êm; nhảy xa thì tới thẳng.
    at = Math.abs(target - at) > 1.6 ? target : mix(at, target, 1 - Math.exp(-step * 9))
    const i = Math.min(names.length - 2, Math.floor(at))
    const t = smooth((at - i - 0.24) / 0.52)
    const from = views[i] ?? views[0]
    const to = views[i + 1] ?? from
    if (!from || !to) return
    near = t < 0.5 ? i : i + 1

    if (
      Number.isNaN(arrived[near] ?? 0) &&
      stalls[near] &&
      Math.abs(t - (near === i ? 0 : 1)) < 0.45
    ) {
      arrived[near] = near === 0 ? clock + 0.35 : Number.NEGATIVE_INFINITY
    }
    stalls.forEach((stall, k) => {
      if (!stall) return
      const seen = Math.abs(k - at) < 1.35
      if (stall.group.visible && !seen)
        for (const map of stall.textures) if (Math.abs(k - at) > 2.5) map.dispose()
      stall.group.visible = seen
      if (!seen) {
        level[k] = 1
        return
      }
      const since = clock - (arrived[k] ?? Number.NaN)
      // Tay cuộn cầm nhịp: tới gần thì mọi món còn lơ lửng, dừng trước tiệm thì về chỗ, đi tiếp lại bay lên.
      const off = k === 0 ? at : Math.abs(at - k)
      const byHand = Math.min(1, Math.max(0, (off - 0.05) / 0.17))
      // Mở màn, hoặc bấm vào quầy: cả tiệm bật lên một lượt rồi rơi về.
      const hop = Number.isNaN(since) ? 0 : leap(since)
      level[k] = step ? mix(level[k] ?? 0, byHand, 1 - Math.exp(-step * 5)) : byHand
      play(stall, Math.max(level[k] ?? 0, hop), clock)
      const sign = signs[k]
      if (sign) tune(sign.mesh, 'lift', stall.lift.value)
    })
    if (near <= 1) ledger?.(clock)
    for (const s of steams) tune(s, 'time', clock)

    leanX = mix(leanX, pointerX, 1 - Math.exp(-step * 4))
    leanY = mix(leanY, pointerY, 1 - Math.exp(-step * 4))
    const far = mix(from.far, to.far, t)
    // Lùi ra một chút khi đi ngang, như người bước dọc dãy phố.
    eye.lerpVectors(from.eye, to.eye, t)
    eye.z += Math.sin(Math.PI * t) * far * 0.3
    const swayX = (leanX * 0.1 + Math.sin(clock * 0.35) * 0.008) * far
    const swayY = (-leanY * 0.05 + Math.sin(clock * 0.27 + 1) * 0.004) * far
    camera.position.copy(eye)
    camera.quaternion.slerpQuaternions(from.turn, to.turn, t)
    camera.translateX(swayX)
    camera.translateY(swayY)

    // Lệch khung ngược chiều nghiêng: món hàng đứng yên, chỉ hậu cảnh trôi.
    const h = mix(from.frame.h, to.frame.h, t)
    const x = mix(from.frame.x, to.frame.x, t) - swayX / far
    const y = mix(from.frame.y, to.frame.y, t) - swayY / far
    const n = 0.05
    const w = h * aspect
    camera.projectionMatrix.makePerspective(
      (x - w / 2) * n,
      (x + w / 2) * n,
      (y + h / 2) * n,
      (y - h / 2) * n,
      n,
      30,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

    tune(motes, 'time', clock)
    tune(motes, 'box', [w * far * 1.3, h * far * 1.3, far * 0.8])
    tune(motes, 'dot', 3.2 * renderer.getPixelRatio())
    motes.position.copy(eye).add(new Vector3(x * far, y * far, -far * 0.9))

    const a = walls[i] as Color
    const b = walls[i + 1] ?? a
    renderer.setClearColor(behind.lerpColors(a, b, t), 1)
    renderer.render(scene, camera)

    label()

    lines.forEach((line, k) => {
      line.classList.toggle('in', k < near)
    })
    if (near !== marked) {
      marked = near
      jumps.forEach((jump, k) => {
        if (k !== near - 1) {
          jump.removeAttribute('aria-current')
          return
        }
        jump.setAttribute('aria-current', 'true')
        const bar = jump.parentElement
        const left = jump.offsetLeft - ((bar?.clientWidth ?? 0) - jump.offsetWidth) / 2
        bar?.scrollTo({ left, behavior: 'smooth' })
      })
    }
  }

  // ---------- nhãn bám món ----------
  type Box = [left: number, top: number, right: number, bottom: number]
  const hits = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]
  /** Nhãn chỉ hiện ở chỗ trống: không đè tờ giấy, cuộn bill, thanh chọn nghề hay nhãn khác. */
  function label() {
    const stall = stalls[near]
    const show = !!stall && stall.lift.value > 0.55 && Math.abs(at - near) < 0.42
    notes.forEach((group, k) => {
      if (k !== near || !show) for (const { el } of group) el.hidden = true
    })
    if (!stall || !show) return
    const frame = (box as HTMLElement).getBoundingClientRect()
    const taken: Box[] = [[0, frame.height - 64, frame.width, frame.height]]
    for (const el of [panels[near]?.querySelector('.ticket'), tape, hold]) {
      const r = el?.getBoundingClientRect()
      if (r?.width)
        taken.push([r.left - 6, r.top - frame.top - 6, r.right + 6, r.bottom - frame.top + 6])
    }
    for (const note of notes[near] ?? []) {
      const { who, el } = note
      const actor = [...stall.actors].find(([name]) => name.startsWith(who))?.[1]
      if (!actor) continue
      const shape = actor.mesh.geometry
      if (!shape.boundingBox) shape.computeBoundingBox()
      shape.boundingBox?.getCenter(spot3)
      spot3.add(actor.mesh.position).add(stall.group.position).project(camera)
      const x = (spot3.x * 0.5 + 0.5) * frame.width
      const y = (0.5 - spot3.y * 0.5) * frame.height
      el.hidden = false
      note.wide ||= (el.firstElementChild as HTMLElement).offsetWidth
      const right: Box = [x - 6, y - 24, x + 30 + note.wide, y + 24]
      const left: Box = [x - 30 - note.wide, y - 24, x + 6, y + 24]
      const fits = (b: Box) =>
        b[0] > 6 && b[2] < frame.width - 6 && b[1] > 4 && !taken.some((t) => hits(t, b))
      const place = fits(right) ? right : fits(left) ? left : undefined
      el.hidden = !place
      if (!place) continue
      taken.push(place)
      el.classList.toggle('flip', place === left)
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
    }
  }

  // ---------- chạy, dừng ----------
  let held = false
  let shown = true
  let frame = 0
  let before = 0
  function tick(now: number) {
    const step = Math.min(0.05, (now - before) / 1000)
    before = now
    draw(held ? 0 : step)
    fetchNear()
    frame = shown ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (frame || !shown) return
    before = performance.now()
    frame = requestAnimationFrame(tick)
  }
  hold.addEventListener('click', () => {
    held = !held
    hold.ariaPressed = String(held)
  })
  const eyes = new IntersectionObserver(([e]) => {
    shown = !!e?.isIntersecting
    wake()
  })
  const size = new ResizeObserver(measure)

  await Promise.all([bring(0), document.fonts.load('800 80px "Archivo Variable"', 'Sổ ₫')])
  const spot = scrollAnchor(panels)
  box.hidden = helm.hidden = false
  street.classList.add('live')
  spot()
  measure()
  at = whereabouts()
  draw(0)
  size.observe(box)
  eyes.observe(street)
  before = performance.now()
  frame = requestAnimationFrame(tick)

  /** Mỗi lúc tải một tiệm, gần chỗ đang xem trước; không tải tiệm còn cách quá hai căn. */
  const asked = new Set([0])
  let busy = false
  function fetchNear() {
    if (busy) return
    const next = names
      .map((_, i) => i)
      .filter((i) => !asked.has(i) && Math.abs(i - whereabouts()) < 2.2)
      .sort((x, y) => Math.abs(x - at) - Math.abs(y - at))[0]
    if (next === undefined) return
    asked.add(next)
    busy = true
    bring(next)
      .then(measure)
      .catch(close)
      .finally(() => {
        busy = false
      })
  }

  function close() {
    cancelAnimationFrame(frame)
    shown = false
    eyes.disconnect()
    size.disconnect()
    renderer.dispose()
    if (box && helm) box.hidden = helm.hidden = true
    street.classList.remove('live')
  }
  canvas.addEventListener('webglcontextlost', close, { once: true })
  return close
}

const sourceOf = (t: { image: unknown }) => (t.image as HTMLImageElement).src

/** Bật lên trong nửa giây, lơ lửng, rồi rơi về trong một giây. */
const leap = (t: number) => smooth(t / 0.55) * (1 - smooth((t - 1.5) / 1.15))

/** Bật cảnh 3D làm các phần cao thấp khác đi; giữ người đang đọc ở đúng phần đó. */
function scrollAnchor(panels: HTMLElement[]) {
  const reading = panels.find((p) => p.getBoundingClientRect().bottom > innerHeight / 2)
  const below = !reading
  const tail = document.documentElement.scrollHeight - scrollY
  const into = reading ? -reading.getBoundingClientRect().top / reading.offsetHeight : 0
  return () => {
    if (scrollY === 0) return
    const y = below
      ? document.documentElement.scrollHeight - tail
      : scrollY + (reading?.getBoundingClientRect().top ?? 0) + into * (reading?.offsetHeight ?? 0)
    scrollTo({ top: y, behavior: 'instant' })
  }
}
