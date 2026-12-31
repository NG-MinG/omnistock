/**
 * Dựng phim hướng dẫn quán buffet từ màn hình đã quay ở quay/ (xem README). Tên phim ở films.ts.
 *   pnpm render:service waiter                  phim, ảnh chờ, phụ đề và mục lục cho trang giới thiệu
 *   pnpm render:service waiter --look           mỗi câu một khung hình ra xem/, để kiểm bằng mắt
 *   pnpm render:service waiter --look pv-so-do  chỉ một cảnh
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '@remotion/bundler'
import { ensureBrowser, renderMedia, renderStill, selectComposition } from '@remotion/renderer'
import sharp from 'sharp'
import { filmOf } from '../src/service-film/films.ts'
import { cuesOf, FPS, linesOf, plan, type Take, type Voice } from '../src/service-film/timeline.ts'

const here = join(import.meta.dirname, '..')
const takesDir = join(here, 'quay')
const landing = join(here, '../landing')
const [name = '', mode, only] = process.argv.slice(2)
const film = filmOf(name)
const looks = join(here, 'xem/service', film.id)
mkdirSync(looks, { recursive: true })
mkdirSync(join(landing, 'src/films'), { recursive: true })

const browserExecutable = process.env.BROWSER ?? null
if (!browserExecutable) await ensureBrowser()
const serveUrl = await bundle({ entryPoint: join(here, 'src/service-film/index.tsx'), publicDir: takesDir })
// Gói này chép cả quay/, hơn 500 MB, và Remotion không tự xóa.
process.on('exit', () => rmSync(serveUrl, { recursive: true, force: true }))
const common = { serveUrl, browserExecutable, timeoutInMilliseconds: 120_000 }
const composition = await selectComposition({ ...common, id: film.id })
const voice: Voice = JSON.parse(readFileSync(join(takesDir, 'voice.json'), 'utf8'))
const { acts } = plan(film.chapters, (composition.props as { takes: Record<string, Take> }).takes, voice)
const shots = acts.flatMap((a) => a.shots)
const lines = cuesOf(acts, voice)

if (mode === '--look') {
  const jobs = shots
    .filter((s) => !only || s.scene.id === only)
    .flatMap((s) =>
      linesOf(s, voice[s.scene.id] ?? []).map((line, i) => ({
        name: `${s.scene.id}-${i}`,
        frame: Math.round((line.from + (line.to - line.from) * 0.72) * FPS),
      })),
    )
  for (const s of shots.filter((s) => !only || s.scene.id === only)) {
    if (s.lead) jobs.push({ name: `dan-${s.scene.id}`, frame: s.from - Math.round(s.lead / 2) })
    s.take.marks.forEach((m, i) => {
      if (m.kind === 'ring') jobs.push({ name: `nhan-${s.scene.id}-${String(i).padStart(2, '0')}`, frame: s.from + Math.round(((m.t + Math.min(1300, m.ms * 0.6)) / 1000) * FPS) })
    })
  }
  if (!only) for (const a of acts) if (a.card) jobs.push({ name: `chuong-${a.chapter.id}`, frame: a.from + 40 })
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (let job = jobs.shift(); job; job = jobs.shift()) {
        await renderStill({ ...common, composition, frame: job.frame, scale: 0.5, output: join(looks, `${job.name}.png`) })
      }
    }),
  )
} else {
  const start = Date.now()
  await renderStill({ ...common, composition, frame: 75, output: join(looks, 'poster.png') })
  await sharp(join(looks, 'poster.png')).resize(1280).webp({ quality: 82 }).toFile(join(landing, `src/films/${film.id}.webp`))
  let told = 0
  await renderMedia({
    ...common,
    composition,
    codec: 'h264',
    crf: 25,
    x264Preset: 'slow',
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'jpeg',
    jpegQuality: 92,
    audioCodec: 'aac',
    audioBitrate: '96k',
    concurrency: 6,
    outputLocation: join(landing, `public/media/${film.id}.mp4`),
    onProgress: ({ progress }) => {
      if (progress - told < 0.1) return
      told = progress
      console.info(`${Math.round(progress * 100)}%`)
    },
  })
  console.info(`${((Date.now() - start) / 1000).toFixed(0)} giây`)
}
if (mode !== '--look') {
  const stamp = (s: number) => new Date(s * 1000).toISOString().slice(11, 23)
  const cues = lines.map((l, i) => `${i + 1}\n${stamp(l.from)} --> ${stamp(l.to)}\n${l.text}\n`)
  writeFileSync(join(landing, `public/media/${film.id}.vi.vtt`), `WEBVTT\n\n${cues.join('\n')}`)
  const index = {
    seconds: Math.round(composition.durationInFrames / FPS),
    chapters: acts.map((a) => ({
      title: a.chapter.title,
      at: a.from / FPS,
      lead: a.chapter.lead?.text ?? '',
      scenes: a.shots.map((s) => ({
        title: s.scene.title,
        who: s.scene.who,
        at: Math.round(((s.from - s.lead) / FPS) * 100) / 100,
        lines: [...(s.scene.lead ? [s.scene.lead] : []), ...s.scene.lines].map((l) => l.text),
      })),
    })),
  }
  writeFileSync(join(landing, `src/films/${film.id}.json`), `${JSON.stringify(index, null, 2)}\n`)
}
