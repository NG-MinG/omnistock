import { Matrix4, PerspectiveCamera, Quaternion, Scene, Vector3, WebGLRenderer } from 'three'
import { dust, steam, tune } from './air'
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
/** Khoảng dưới, trên của tường (trùng SPANS trong bake.py), mặt tường, và chữ sơn trắng hay mực. */
const paint: Record<string, { low: number; high: number; z: number; white: boolean }> = {
  counter: { low: -1, high: 1.9, z: -0.385, white: false },
  grocery: { low: -1, high: 1.9, z: -0.385, white: false },
  noodle: { low: -1, high: 1.3, z: -0.385, white: true },
  cafe: { low: -1, high: 1.3, z: -0.385, white: false },
  fashion: { low: -1, high: 1.7, z: -0.385, white: false },
  cosmetics: { low: -1, high: 1.35, z: -0.385, white: false },
  salon: { low: 0, high: 5.4, z: -1.2, white: true },
}
/** Đường gạt chuyển nghề và cú lướt vào chỗ của máy quay, tính bằng giây. */
const WIPE = 1.05
const SETTLE = 2.4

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
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** Vào nhanh dần, ra êm. */
const glide = (v: number) => (v < 0.5 ? 8 * v ** 4 : 1 - (-2 * v + 2) ** 4 / 2)
const land = (v: number) => 1 - (1 - clamp(v)) ** 4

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

export async function open(street: HTMLElement, moved: () => boolean) {
  const [box, helm] = street.querySelectorAll<HTMLElement>('.stage')
  const canvas = box?.querySelector('canvas')
  const hold = helm?.querySelector<HTMLButtonElement>('.hold')
  const edge = helm?.querySelector<HTMLElement>('.edge')
  if (!box || !helm || !canvas || !hold || !edge) throw new Error('Thiếu khung cảnh 3D')
  const shade = edge
  const panels = [...street.querySelectorAll<HTMLElement>('[data-stall]')]
  const words = panels.map((p) => p.querySelector<HTMLElement>('.wrap, .work') as HTMLElement)
  const lines = [...helm.querySelectorAll<HTMLElement>('.tape li')]
  const jumps = [...helm.querySelectorAll<HTMLAnchorElement>('.jump a')]

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 2200
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setScissorTest(true)
  const sharp = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const camera = new PerspectiveCamera()

  // Mỗi tiệm một phim trường riêng: máy quay không bao giờ đi qua khoảng trống giữa hai tiệm.
  const scenes = names.map(() => new Scene())
  const stalls: (Stall | undefined)[] = names.map(() => undefined)
  const steams: (ReturnType<typeof steam> | undefined)[] = []
  const signs: (Sign | undefined)[] = []
  const motes = dust(innerWidth < 700 ? 50 : 100)
  let ledger: ((time: number) => void) | undefined

  async function bring(i: number) {
    const name = names[i]
    if (!name) return
    const stall = await loadStall(name, small, sharp)
    if (name === 'counter') ledger = makeLedger(stall, sales)
    if (name === 'noodle' || name === 'cafe') {
      const cloud = name === 'noodle' ? steam(0.17, 0.24) : steam(0.075, 0.13)
      if (name === 'noodle') cloud.position.set(0, 0.085, 0.05)
      else cloud.position.set(-0.03, 0.155, 0.08)
      steams[i] = cloud
      stall.group.add(cloud)
    }
    const title = panels[i]?.querySelector('h2')?.textContent
    const wall = stall.textures.wall
    if (title && wall) {
      const sign = makeSign(title, !!paint[name]?.white, wall)
      signs[i] = sign
      stall.group.add(sign.mesh)
    }
    // Đẩy bề mặt lên card đồ họa trước, mỗi khung hình một ảnh, để lúc chuyển cảnh không khựng.
    for (const t of Object.values(stall.textures)) {
      renderer.initTexture(t)
      await new Promise(requestAnimationFrame)
    }
    scenes[i]?.add(stall.group)
    stalls[i] = stall
  }

  // ---------- máy quay ----------
  const views: (View | undefined)[] = []
  const up = new Vector3(0, 1, 0)
  let across = 1
  let down = 1
  let aspect = 1
  let roof = 64
  function measure() {
    const { clientWidth, clientHeight } = box as HTMLElement
    across = clientWidth
    down = clientHeight
    aspect = across / down
    roof = Number.parseFloat(getComputedStyle(box as HTMLElement).top)
    renderer.setSize(across, down, false)
    stalls.forEach((stall, i) => {
      if (!stall) return
      const turn = new Quaternion().setFromRotationMatrix(
        new Matrix4().lookAt(new Vector3(), new Vector3(...stall.head.look), up),
      )
      const view = {
        eye: new Vector3(...stall.head.eye),
        turn,
        frame: framing(stall.name, stall.head, aspect),
        far: Math.abs(stall.head.eye[2]),
      }
      contain(stall, view)
      views[i] = view
      hang(i, stall, view)
    })
  }

  /** Điểm trên tường nằm sau một điểm ảnh, nhìn từ chỗ máy quay dừng. */
  function behind(stall: Stall, view: View, px: number, py: number) {
    const { x, y, h } = view.frame
    const ray = new Vector3(
      x + (px / across - 0.5) * h * aspect,
      y + (0.5 - py / down) * h,
      -1,
    ).applyQuaternion(view.turn)
    const far = ((paint[stall.name]?.z ?? 0) - view.eye.z) / ray.z
    return ray.multiplyScalar(far).add(view.eye)
  }

  /** Màn hình rất rộng thì thu khung lại cho tường luôn phủ kín, chừa phần cho máy quay lướt. */
  function contain(stall: Stall, view: View) {
    const [l, r] = stall.head.span
    const spare = (r - l) * 0.03
    for (let k = 0; k < 40; k++) {
      const left = Math.min(behind(stall, view, 0, 0).x, behind(stall, view, 0, down * 0.6).x)
      const right = Math.max(
        behind(stall, view, across, 0).x,
        behind(stall, view, across, down * 0.6).x,
      )
      if (left > l + spare && right < r - spare) return
      if (stall.name === 'counter') return
      view.frame.h *= 0.985
      view.frame.x *= 0.985
    }
  }

  /** Đặt chữ lên tường đúng chỗ tên nghề đứng trong trang. */
  function hang(i: number, stall: Stall, view: View) {
    const h2 = panels[i]?.querySelector<HTMLElement>('h2')
    const [sign, wall, word] = [signs[i], paint[stall.name], words[i]]
    if (!sign || !wall || !word || !h2) return
    const size = Number.parseFloat(getComputedStyle(h2).fontSize)
    const left = h2.offsetLeft
    const k = size / 300
    // Chân chữ nằm hẳn trên mép quầy, kể cả đuôi chữ Q, g, p.
    const shelf = (px: number) => {
      const p = behind(stall, view, px, 0).setY(0).sub(view.eye)
      p.applyQuaternion(view.turn.clone().invert())
      return (0.5 - (p.y / -p.z - view.frame.y) / view.frame.h) * down
    }
    const table = Math.min(shelf(left), shelf(left + sign.wide * k))
    const base = Math.min(h2.offsetTop + size * 0.86, table - size * 0.27)
    const [x0, x1] = [left - 20 * k, left + (sign.wide - 20) * k]
    const [y0, y1] = [base - 330 * k, base + 110 * k]
    const spots = [
      [x0, y0],
      [x0, y1],
      [x1, y0],
      [x1, y1],
    ] as const
    spots.forEach(([px, py], n) => {
      const p = behind(stall, view, px, py)
      sign.corners.setXYZ(n, p.x, p.y, wall.z + 0.0015)
    })
    sign.corners.needsUpdate = true
    const rest = new Matrix4()
      .makeRotationFromQuaternion(view.turn.clone().invert())
      .multiply(new Matrix4().makeTranslation(view.eye.clone().negate()))
    tune(sign.mesh, 'rest', rest)
    const { x, y, h } = view.frame
    const [sx, sy] = [across / (h * aspect) / (x1 - x0), down / h / (y1 - y0)]
    tune(sign.mesh, 'fit', [
      sx,
      sy,
      (across / 2 - x0) / (x1 - x0) - x * sx,
      (y1 - down / 2) / (y1 - y0) - y * sy,
    ])
    const [l, r] = stall.head.span
    tune(sign.mesh, 'brick', [l, wall.low, r - l, wall.high - wall.low])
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

  /** Vị trí theo chỗ đang cuộn: 0 là quầy đầu, 6 là tiệm tóc; phần lẻ là đang ở giữa hai phần. */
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
    return i + clamp((middle - a) / (b - a))
  }

  let clock = 0
  /** Tiệm đang xem, tiệm đang gạt vào, và đã gạt được bao nhiêu. */
  let now = 0
  let next = -1
  let wiped = 0
  let marked = -1
  let drift = 0
  const since = names.map(() => Number.NEGATIVE_INFINITY)
  const from = names.map(() => 1)

  /** Quay một tiệm vào phần màn hình từ `left` tới `right`; `slide` là phần cả khung bị kéo lệch. */
  function shoot(k: number, left: number, right: number, slide: number) {
    const [view, scene, stall] = [views[k], scenes[k], stalls[k]]
    if (!view || !scene || !stall || right - left < 0.5) return
    if (k === 0) ledger?.(clock)
    const cloud = steams[k]
    if (cloud) tune(cloud, 'time', clock)
    const { far, frame } = view
    // Vừa vào cảnh thì máy quay còn lệch sang bên, rồi lướt về chỗ và dừng êm.
    const late = 1 - land((clock - (since[k] ?? 0)) / SETTLE)
    const room = aspect > 1 ? 1 : 0.6
    const x = (late * 0.15 * (from[k] ?? 1) + leanX * 0.09 + drift * 0.05) * far * room
    const y = (-leanY * 0.04 + late * 0.03) * far
    camera.position.copy(view.eye)
    camera.quaternion.copy(view.turn)
    camera.translateX(x)
    camera.translateY(y)
    // Bù khung ngược chiều máy quay: món hàng đứng yên, chỉ tiền cảnh và hậu cảnh trượt qua nhau.
    const h = frame.h * (1 - late * 0.07)
    const w = h * aspect
    const cx = frame.x * (1 - late * 0.07) - x / far - (slide / across) * w
    const cy = frame.y - y / far
    const n = 0.05
    camera.projectionMatrix.makePerspective(
      (cx - w / 2) * n,
      (cx + w / 2) * n,
      (cy + h / 2) * n,
      (cy - h / 2) * n,
      n,
      30,
    )
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    scene.add(motes)
    tune(motes, 'time', clock)
    tune(motes, 'box', [w * far * 1.3, h * far * 1.3, far * 0.8])
    tune(motes, 'dot', 3.2 * renderer.getPixelRatio())
    motes.position.copy(view.eye).add(new Vector3(cx * far, cy * far, -far * 0.9))
    renderer.setScissor(left, 0, right - left, down)
    renderer.render(scene, camera)
  }

  /** Chữ của tiệm cũ tan trước khi đường gạt tới, chữ tiệm mới hiện khi cảnh đã gần vào chỗ, nên không bao giờ chồng nhau. */
  function show(k: number, seen: number, top: number) {
    const word = words[k]
    if (!word) return
    word.style.opacity = seen.toFixed(3)
    word.style.translate = `0 ${(top + (1 - seen) * 14).toFixed(1)}px`
    word.classList.toggle('off', seen < 0.5)
  }

  function draw(step: number) {
    clock += step
    const place = whereabouts()
    const want = Math.round(place)
    if (next < 0 && want !== now && stalls[want]) {
      next = want
      wiped = 0
      from[want] = Math.sign(want - now)
      since[want] = clock
    }
    if (next >= 0) {
      // Người xem đã đi tiếp thì gạt nhanh hơn để theo kịp; đang bấm dừng thì cắt thẳng.
      wiped = step ? wiped + (step / WIPE) * (want === next ? 1 : 2) : 1
      if (wiped >= 1) {
        if (!step) since[next] = Number.NEGATIVE_INFINITY
        now = next
        next = -1
      }
    }
    const ease = 1 - Math.exp(-step * 4)
    leanX = mix(leanX, pointerX, ease)
    leanY = mix(leanY, pointerY, ease)
    drift = mix(drift, Math.max(-0.5, Math.min(0.5, place - (next < 0 ? now : next))), ease)

    // Hết phố thì khung hình trôi lên theo trang, chữ đi cùng.
    const top = Math.min(0, (box as HTMLElement).getBoundingClientRect().top - roof)
    const seen = next < 0 ? now : next
    if (next < 0) {
      shoot(now, 0, across, 0)
      show(now, 1, top)
    } else {
      const e = glide(wiped)
      const ahead = next > now
      const line = Math.round(across * (ahead ? 1 - e : e))
      const pull = across * 0.16 * (ahead ? 1 : -1)
      const [out, come] = [-pull * e, pull * (1 - e)]
      const [a, b] = ahead ? [0, line] : [line, across]
      const [c, d] = ahead ? [line, across] : [0, line]
      shoot(now, a, b, out)
      shoot(next, c, d, come)
      show(now, 1 - clamp(wiped / 0.28), top)
      show(next, land((wiped - 0.62) / 0.38), top)
      shade.style.opacity = Math.sin(Math.PI * e).toFixed(3)
      shade.style.transform = `translateX(${line}px) scaleX(${ahead ? 1 : -1})`
    }
    shade.hidden = next < 0

    if (seen !== marked) {
      marked = seen
      words.forEach((_, k) => {
        if (k !== now && k !== next) show(k, 0, 0)
      })
      lines.forEach((line, k) => {
        line.classList.toggle('in', k === seen - 1)
      })
      jumps.forEach((jump, k) => {
        if (k !== seen - 1) {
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

  // Đi bằng phím Tab tới đường dẫn của một nghề đang khuất thì đưa nghề đó ra.
  words.forEach((word, k) => {
    word.addEventListener('focusin', () => {
      if (Math.round(whereabouts()) !== k) panels[k]?.scrollIntoView({ block: 'center' })
    })
  })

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

  const asked = new Set([0])
  await Promise.all([bring(0), document.fonts.load('800 80px "Archivo Variable"', 'Sổ ₫')])
  // Mở trang ngay giữa phố thì tải luôn nghề đó, khỏi phải gạt từ quầy đầu sang.
  const first = scrollAnchor(panels, moved()).reading
  if (first > 0) {
    asked.add(first)
    await bring(first)
  }
  const keepPlace = scrollAnchor(panels, moved())
  addEventListener('pagehide', keepPlace.save)
  box.hidden = helm.hidden = false
  street.classList.add('live')
  keepPlace.restore()
  measure()
  const here = Math.round(whereabouts())
  if (stalls[here]) now = here
  draw(0)
  size.observe(box)
  eyes.observe(street)
  before = performance.now()
  frame = requestAnimationFrame(tick)

  /** Mỗi lúc tải một tiệm, gần chỗ đang xem trước; không tải tiệm còn cách quá hai căn. */
  let busy = false
  function fetchNear() {
    if (busy) return
    const next = names
      .map((_, i) => i)
      .filter((i) => !asked.has(i) && Math.abs(i - whereabouts()) < 2.2)
      .sort((x, y) => Math.abs(x - whereabouts()) - Math.abs(y - whereabouts()))[0]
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
    removeEventListener('pagehide', keepPlace.save)
    if (box && helm) box.hidden = helm.hidden = true
    street.classList.remove('live')
    for (const word of words) word.removeAttribute('style')
  }
  canvas.addEventListener('webglcontextlost', close, { once: true })
  return close
}

const KEEP = 'street-place'
const restHeight = () => document.documentElement.scrollHeight - scrollY

/**
 * Bật cảnh 3D làm các phần cao thấp khác đi; giữ người đang đọc ở đúng phần đó.
 * Trình duyệt nhớ chỗ cuộn bằng điểm ảnh của trang có 3D, nên tải lại trang thì phải tự nhớ theo phần.
 * `moved`: người xem đã tự cuộn từ lúc trang mở, khi đó chỗ đang đứng mới là đúng.
 */
function scrollAnchor(panels: HTMLElement[], moved: boolean) {
  const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
  const saved = sessionStorage.getItem(KEEP)
  const save = () => {
    const k = panels.findIndex((p) => p.getBoundingClientRect().bottom > innerHeight / 2)
    sessionStorage.setItem(KEEP, JSON.stringify({ k, tail: restHeight() }))
  }
  let reading = panels.findIndex((p) => p.getBoundingClientRect().bottom > innerHeight / 2)
  let tail = restHeight()
  if (!moved) {
    const linked = panels.findIndex((p) => p.id && `#${p.id}` === location.hash)
    if (visit?.type !== 'navigate' && saved) ({ k: reading, tail } = JSON.parse(saved))
    else if (linked > 0) reading = linked
  }
  const restore = () => {
    if (reading === 0) return
    const panel = panels[reading]
    if (!panel) scrollTo({ top: document.documentElement.scrollHeight - tail, behavior: 'instant' })
    else {
      const r = panel.getBoundingClientRect()
      const top = scrollY + r.top + r.height / 2 - innerHeight / 2
      scrollTo({ top, behavior: 'instant' })
    }
  }
  return { reading, restore, save }
}
