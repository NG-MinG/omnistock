import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { CDPSession, Locator, Page } from '@playwright/test'
import { SCENES } from '../../studio/src/service-film/films'

/** Chạy nháp để dò nút: `NHAP=1`, không quay, không chờ lời đọc. */
export const DRAFT = !!process.env.NHAP
const OUT = join(import.meta.dirname, '../../studio/quay')

export type Who = 'desk' | 'phone'
type Box = { x: number; y: number; w: number; h: number }
/** Việc xảy ra trên màn hình, tính theo mili giây từ đầu cảnh. Xưởng phim đọc lại để lia máy và vẽ con trỏ. */
type Mark =
  | { t: number; kind: 'line'; index: number }
  | { t: number; kind: 'move' | 'press'; who: Who; x: number; y: number }
  | { t: number; kind: 'look'; who: Who; box: Box | null }
  | { t: number; kind: 'ring'; who: Who; box: Box; ms: number; note?: string }

const voice: Record<string, number[]> = DRAFT
  ? {}
  : JSON.parse(readFileSync(join(OUT, 'voice.json'), 'utf8'))

/** Con trỏ đi tới nơi, rồi đứng lại cho người xem đọc nhãn, rồi mới bấm. */
const TRAVEL = 800
const READ = 900
const AFTER = 900
/** Nghỉ giữa hai câu, và cuối cảnh. */
const BREATH = 900
const END = 1500

/** Một cảnh: quay một hoặc hai máy cùng lúc, giữ nhịp theo lời đọc. */
export class Scene {
  private readonly start = Date.now()
  private readonly marks: Mark[] = []
  private readonly cameras: Camera[] = []
  private speechEnds = 0
  private next = 0

  private constructor(
    private readonly id: string,
    private readonly pages: Partial<Record<Who, Page>>,
  ) {}

  static async open(id: string, pages: Partial<Record<Who, Page>>) {
    if (!SCENES.some((s) => s.id === id)) throw new Error(`Không có cảnh ${id}`)
    const scene = new Scene(id, pages)
    if (!DRAFT) {
      for (const [who, page] of Object.entries(pages)) {
        scene.cameras.push(await Camera.roll(page, join(OUT, id), who, scene.start))
      }
    }
    return scene
  }

  private now = () => Date.now() - this.start

  private page(who: Who) {
    const page = this.pages[who]
    if (!page) throw new Error(`${this.id}: không quay ${who}`)
    return page
  }

  pause = (ms: number) => new Promise((done) => setTimeout(done, DRAFT ? 0 : Math.max(0, ms)))

  /** Chờ câu trước đọc xong rồi mới sang câu này. */
  async line() {
    await this.pause(this.speechEnds + BREATH - this.now())
    const index = this.next++
    this.marks.push({ t: this.now(), kind: 'line', index })
    this.speechEnds = this.now() + (voice[this.id]?.[index] ?? 0)
  }

  /** Lia máy tới một chỗ; không có chỗ nào thì lùi ra thấy cả màn hình. */
  async look(who: Who, first: Locator | null, last = first) {
    let box: Box | null = null
    if (first && last) {
      const [a, b] = [await settled(first), await settled(last)]
      const [x, y] = [Math.min(a.x, b.x), Math.min(a.y, b.y)]
      box = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
    }
    this.marks.push({ t: this.now(), kind: 'look', who, box })
  }

  /** Khung quanh một chỗ, kèm nhãn giải thích. Đứng chờ khung tắt: màn mà cuộn lúc đó thì khung chỉ sai chỗ. */
  async ring(who: Who, target: Locator, note: string, ms = 2800) {
    this.marks.push({ t: this.now(), kind: 'ring', who, box: await boxOf(target), ms, note })
    await this.pause(ms + 150)
  }

  async tap(who: Who, target: Locator, note: string, after = AFTER) {
    const b = await ready(target)
    const at = { x: b.x + b.w / 2, y: b.y + b.h / 2 }
    const ring = { t: this.now(), kind: 'ring' as const, who, box: b, ms: 0, note }
    this.marks.push(ring, { t: this.now(), kind: 'move', who, ...at })
    await this.pause(TRAVEL + READ)
    this.marks.push({ t: this.now(), kind: 'press', who, ...at })
    await this.pause(90)
    await target.click()
    ring.ms = this.now() - ring.t + 150
    await this.pause(after)
    return ring
  }

  async type(who: Who, target: Locator, text: string, note: string) {
    const ring = await this.tap(who, target, note, 250)
    await target.fill('')
    if (DRAFT) await target.fill(text)
    else await target.pressSequentially(text, { delay: 110 })
    ring.ms = this.now() - ring.t + 700
    await this.pause(AFTER)
  }

  async cut() {
    if (this.next !== SCENES.find((s) => s.id === this.id)?.lines.length) {
      throw new Error(`${this.id}: mới đọc ${this.next} câu`)
    }
    await this.pause(this.speechEnds + END - this.now())
    const ms = this.now()
    if (DRAFT) return
    for (const camera of this.cameras) await camera.stop(ms)
    const sizes = Object.fromEntries(
      Object.keys(this.pages).map((who) => [who, this.page(who as Who).viewportSize()]),
    )
    writeFileSync(join(OUT, `${this.id}.json`), JSON.stringify({ ms, sizes, marks: this.marks }))
  }
}

async function boxOf(target: Locator): Promise<Box> {
  const b = await target.first().boundingBox()
  if (!b) throw new Error(`Không thấy ${target}`)
  return { x: b.x, y: b.y, w: b.width, h: b.height }
}

/** Màn hình vừa đổi thì nút có thể được vẽ lại ngay lúc đang đo: đo lại từ đầu. */
async function ready(target: Locator, tries = 5): Promise<Box> {
  await target.waitFor()
  try {
    await target.scrollIntoViewIfNeeded({ timeout: 2000 })
    return await settled(target)
  } catch (e) {
    if (tries === 0) throw e
    return ready(target, tries - 1)
  }
}

/** Hộp thoại đang trượt vào thì chờ nó đứng yên, để con trỏ chỉ đúng chỗ. */
async function settled(target: Locator) {
  let box = await boxOf(target)
  for (;;) {
    await new Promise((done) => setTimeout(done, 60))
    const again = await boxOf(target)
    if (Math.abs(again.x - box.x) + Math.abs(again.y - box.y) < 0.5) return again
    box = again
  }
}

/** Nhận từng khung hình Chromium vẽ ra, kèm giờ vẽ, rồi ghép thành phim 30 hình/giây. */
class Camera {
  private readonly frames: { file: string; t: number }[] = []

  private constructor(
    private readonly cdp: CDPSession,
    private readonly folder: string,
    private readonly who: string,
  ) {}

  static async roll(page: Page, scene: string, who: string, start: number) {
    const folder = join(scene, who)
    rmSync(folder, { recursive: true, force: true })
    mkdirSync(folder, { recursive: true })
    const cdp = await page.context().newCDPSession(page)
    const camera = new Camera(cdp, folder, who)
    const first = new Promise<void>((done) => {
      cdp.on('Page.screencastFrame', (f) => {
        void cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
        const t = (f.metadata.timestamp ?? 0) * 1000 - start
        // Phim 30 hình/giây: hai khung sát nhau thì khung sau thay khung trước.
        if (t - (camera.frames.at(-2)?.t ?? -99) < 30) camera.frames.pop()
        const file = `${String(camera.frames.length).padStart(5, '0')}.jpg`
        writeFileSync(join(folder, file), Buffer.from(f.data, 'base64'))
        camera.frames.push({ file, t })
        done()
      })
    })
    await cdp.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 92,
      maxWidth: 2560,
      maxHeight: 1600,
    })
    await first
    return camera
  }

  async stop(ms: number) {
    await this.cdp.send('Page.stopScreencast')
    await this.cdp.detach()
    const list = this.frames.map((f, i) => {
      const from = i ? f.t : 0
      const until = this.frames[i + 1]?.t ?? ms
      return `file '${f.file}'\nduration ${Math.max(0.001, (until - from) / 1000).toFixed(4)}`
    })
    list.push(`file '${this.frames.at(-1)?.file}'`)
    writeFileSync(join(this.folder, 'list.txt'), list.join('\n'))
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-y', '-f', 'concat', '-i', join(this.folder, 'list.txt')],
      ...['-vf', 'fps=30,scale=in_range=pc:out_range=tv,format=yuv420p', '-t', String(ms / 1000)],
      ...['-c:v', 'libx264', '-crf', '15', '-preset', 'veryfast', '-g', '15'],
      join(this.folder, `../../${this.id}-${this.who}.mp4`),
    ])
    rmSync(this.folder, { recursive: true, force: true })
  }

  private get id() {
    return this.folder.split('/').at(-2)
  }
}
