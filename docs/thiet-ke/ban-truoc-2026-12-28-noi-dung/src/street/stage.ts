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
/**
 * Chữ trên tường trắng hay mực. Khi màn ngang: chân chữ đứng ở đâu (phần chiều cao màn hình)
 * và chữ rộng tới đâu (phần bề ngang), để món hàng chỉ che một phần chữ.
 */
const paint: Record<string, { white: boolean; base: number; wide: number }> = {
  grocery: { white: false, base: 0.42, wide: 0.7 },
  noodle: { white: true, base: 0.43, wide: 0.7 },
  cafe: { white: false, base: 0.42, wide: 0.7 },
  fashion: { white: false, base: 0.345, wide: 0.6 },
  cosmetics: { white: false, base: 0.41, wide: 0.62 },
  salon: { white: true, base: 0.335, wide: 0.66 },
}
/** Đèn tắt ở tiệm cũ, nắng quét qua tiệm mới, và cú lùi vào chỗ của máy quay, tính bằng giây. */
const DIM = 0.42
const DAWN = 1.25
const SETTLE = 2.6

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
const land = (v: number) => 1 - (1 - clamp(v)) ** 4

/** Khung của từng tiệm: món chính luôn ở giữa, phía trên là chữ, phía dưới chừa sàn cho thanh kính. */
function framing(name: string, head: Head, aspect: number): Frame {
  if (name === 'counter') {
    if (aspect >= 1) {
      // Trùng cách ảnh tĩnh được cắt: phủ kín, bám đỉnh.
      const h = Math.min(head.tall, head.wide / aspect)
      return { x: 0, y: (head.tall - h) / 2, h }
    }
    const h = Math.max(0.42, 0.27 / aspect)
    return { x: -0.012, y: -h * 0.02, h }
  }
  const h = aspect >= 1 ? head.tall * 0.98 : Math.max(head.tall * 1.1, (head.wide * 0.94) / aspect)
  // Quán ăn nhìn từ cao xuống tô, nên ngẩng khung lên để còn tường cho chữ.
  const lift = name === 'noodle' ? (aspect >= 1 ? 0.005 : 0.045) : aspect >= 1 ? 0.075 : 0.06
  return { x: 0, y: -h * lift, h }
}

export async function open(street: HTMLElement, moved: () => boolean) {
  const [box, helm] = street.querySelectorAll<HTMLElement>('.stage')
  const canvas = box?.querySelector('canvas')
  const hold = helm?.querySelector<HTMLButtonElement>('.hold')
  const sample = helm?.querySelector<HTMLElement>('.sample')
  if (!box || !helm || !canvas || !hold || !sample) throw new Error('Thiếu khung cảnh 3D')
  const note = sample
  const panels = [...street.querySelectorAll<HTMLElement>('[data-stall]')]
  const words = panels.map((p) => p.querySelector<HTMLElement>('.wrap, .work') as HTMLElement)
  const jumps = [...helm.querySelectorAll<HTMLAnchorElement>('.jump a')]

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const small = Math.max(innerWidth, innerHeight) * Math.min(devicePixelRatio, 2) < 2200
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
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
      if (name === 'noodle') cloud.position.set(0, 0.165, 0)
      else cloud.position.set(0, 0.29, 0)
      steams[i] = cloud
      stall.group.add(cloud)
    }
    const title = panels[i]?.querySelector('h2')?.textContent
    const wall = paint[name]
    if (title && wall) {
      const sign = makeSign(title, wall.white, stall)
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
  function measure() {
    const { clientWidth, clientHeight } = box as HTMLElement
    across = clientWidth
    down = clientHeight
    aspect = across / down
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
    const far = (stall.head.wall[4] - view.eye.z) / ray.z
    return ray.multiplyScalar(far).add(view.eye)
  }

  /** Màn hình rất rộng thì thu khung lại cho tường luôn phủ kín, chừa phần cho máy quay lướt. */
  function contain(stall: Stall, view: View) {
    const [l, r] = stall.head.wall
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

  /** Sơn tên nghề lên tường, chính giữa, to hết mức mà vẫn chừa lề; món hàng đứng che chân chữ. */
  function hang(i: number, stall: Stall, view: View) {
    const [sign, wall] = [signs[i], paint[stall.name]]
    if (!sign || !wall) return
    const wide = aspect >= 1
    // Chân chữ không bao giờ tụt xuống dưới chân tường.
    const foot = new Vector3(0, stall.head.wall[2], stall.head.wall[4]).sub(view.eye)
    foot.applyQuaternion(view.turn.clone().invert())
    const floor = (0.5 - (foot.y / -foot.z - view.frame.y) / view.frame.h) * down
    const base = Math.min(down * (wide ? wall.base : 0.31), floor - down * 0.012)
    const k = Math.min(
      (across * (wide ? wall.wide : 0.9)) / (sign.wide - 40),
      (wide ? (base - 76) / 0.86 : down * 0.2) / 300,
    )
    const left = (across - (sign.wide - 40) * k) / 2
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
      sign.corners.setXYZ(n, p.x, p.y, stall.head.wall[4] + 0.0015)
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
  /** Tiệm đang xem, tiệm sắp vào, và đèn đã tắt được bao nhiêu. */
  let now = 0
  let next = -1
  let dimmed = 0
  let marked = -1
  let drift = 0
  const since = names.map(() => Number.NEGATIVE_INFINITY)
  const from = names.map(() => 1)

  function shoot(k: number) {
    const [view, scene, stall] = [views[k], scenes[k], stalls[k]]
    if (!view || !scene || !stall) return
    if (k === 0) ledger?.(clock)
    const cloud = steams[k]
    const { far, frame } = view
    const age = clock - (since[k] ?? 0)
    // Đèn viền lên trước cho thấy dáng món hàng, rồi nắng mới quét vào.
    const dawn = clamp((age - 0.08) / DAWN)
    const sun = (1 - (1 - dawn) ** 2.2) * (1 - dimmed)
    stall.sun.value = sun
    const sign = signs[k]
    if (sign) tune(sign.mesh, 'rise', clamp((age - 0.2) / 1.4))
    if (cloud) {
      cloud.visible = sun > 0.5
      tune(cloud, 'time', clock)
    }
    // Vừa vào cảnh thì máy quay ở sát món hàng và lệch sang bên, rồi lùi về chỗ và dừng êm; sau đó chỉ thở nhẹ.
    const late = 1 - land(age / SETTLE)
    const room = aspect > 1 ? 1 : 0.6
    const sway = Math.sin(clock * 0.42) * 0.011
    const x = (late * 0.11 * (from[k] ?? 1) + leanX * 0.09 + drift * 0.07 + sway) * far * room
    const y = (-leanY * 0.04 + late * 0.025) * far
    const z = -late * 0.17 * far
    camera.position.copy(view.eye)
    camera.quaternion.copy(view.turn)
    camera.translateX(x)
    camera.translateY(y)
    camera.translateZ(z)
    // Bù khung ngược chiều máy quay: món hàng đứng yên, chỉ tiền cảnh và hậu cảnh trượt qua nhau.
    const h = frame.h
    const w = h * aspect
    const cx = frame.x - x / far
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
    motes.visible = sun > 0.5
    tune(motes, 'time', clock)
    tune(motes, 'box', [w * far * 1.3, h * far * 1.3, far * 0.8])
    tune(motes, 'dot', 3.2 * renderer.getPixelRatio())
    motes.position.copy(view.eye).add(new Vector3(cx * far, cy * far, -far * 0.9))
    renderer.render(scene, camera)
  }

  /** Chữ của tiệm cũ tan khi đèn tắt; chữ tiệm mới hiện khi nắng đã vào, nên không bao giờ chồng nhau. */
  function show(k: number, seen: number, top: number) {
    const word = words[k]
    if (!word) return
    word.style.opacity = seen.toFixed(3)
    word.style.translate = `0 ${top.toFixed(1)}px`
    word.classList.toggle('off', seen < 0.5)
  }

  function draw(step: number) {
    clock += step
    const place = whereabouts()
    const want = Math.round(place)
    if (want !== now && stalls[want]) next = want
    // Người xem quay lại tiệm cũ giữa chừng thì đèn sáng lại, không đổi cảnh nữa.
    else if (want === now) next = -1
    if (next >= 0) {
      dimmed = step ? Math.min(1, dimmed + step / DIM) : 1
      if (dimmed === 1) {
        from[next] = Math.sign(next - now)
        since[next] = step ? clock : Number.NEGATIVE_INFINITY
        now = next
        next = -1
        dimmed = 0
      }
    } else dimmed = step ? Math.max(0, dimmed - step / DIM) : 0
    const ease = 1 - Math.exp(-step * 4)
    leanX = mix(leanX, pointerX, ease)
    leanY = mix(leanY, pointerY, ease)
    drift = mix(drift, Math.max(-0.5, Math.min(0.5, place - now)), ease)

    // Hết phố thì khung hình trôi lên theo trang, chữ đi cùng.
    const top = Math.min(0, (box as HTMLElement).getBoundingClientRect().top)
    shoot(now)
    show(now, clamp((clock - (since[now] ?? 0) - 0.5) / 0.5) * (1 - clamp(dimmed * 1.6)), top)

    if (now !== marked) {
      marked = now
      words.forEach((_, k) => {
        if (k !== now) show(k, 0, 0)
      })
      note.hidden = now > 0
      jumps.forEach((jump, k) => {
        if (k !== now - 1) {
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
