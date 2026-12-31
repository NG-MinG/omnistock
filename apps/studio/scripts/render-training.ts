/**
 * Dựng video hướng dẫn nghiệp vụ nhà hàng & buffet (1920x1080, 30fps, H.264 + AAC).
 *
 * Cách chạy (từ apps/studio):
 *   node scripts/render-training.ts --stills   # chụp khung hình mọi cảnh + ghép contact sheet
 *   node scripts/render-training.ts            # render MP4 hoàn chỉnh + tệp phụ đề .srt
 *   BROWSER=<path> node scripts/render-training.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '@remotion/bundler'
import { ensureBrowser, getCompositions, renderMedia, renderStill } from '@remotion/renderer'
import sharp from 'sharp'
import type { TimelineManifest } from '../src/training-video/types'

const here = join(import.meta.dirname, '..')
const publicDir = join(here, 'public-training')
const outDir = join(here, 'out')
const stillsDir = join(outDir, 'stills')
mkdirSync(stillsDir, { recursive: true })

const manifestPath = join(here, 'src/training-video/timeline.json')
const manifest = JSON.parse(readFileSync(manifestPath, 'utf-8')) as TimelineManifest

const args = process.argv.slice(2)
const stillsOnly = args.includes('--stills')

function msToSrt(ms: number): string {
  const totalSec = Math.floor(ms / 1000)
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  const rem = Math.round(ms % 1000)
  const pad = (n: number, l = 2) => String(n).padStart(l, '0')
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(rem, 3)}`
}

function writeSrt(target: string) {
  let idx = 1
  const lines: string[] = []
  for (const scene of manifest.scenes) {
    const baseMs = (scene.startFrame / manifest.fps) * 1000
    for (const cue of scene.cues) {
      lines.push(
        String(idx++),
        `${msToSrt(baseMs + cue.startMs)} --> ${msToSrt(baseMs + cue.endMs)}`,
        cue.text,
        '',
      )
    }
  }
  writeFileSync(target, lines.join('\n'), 'utf-8')
  console.info('Đã xuất phụ đề:', target)
}

async function makeContactSheet(files: string[], outPath: string) {
  const cols = 4
  const cellW = 480
  const cellH = 270
  const rows = Math.ceil(files.length / cols)
  const composites = await Promise.all(
    files.map(async (f, i) => {
      const buf = await sharp(f).resize(cellW, cellH, { fit: 'cover' }).toBuffer()
      return {
        input: buf,
        left: (i % cols) * cellW,
        top: Math.floor(i / cols) * cellH,
      }
    }),
  )
  await sharp({
    create: {
      width: cols * cellW,
      height: rows * cellH,
      channels: 4,
      background: { r: 244, g: 245, b: 251, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath)
  console.info('Đã ghép contact sheet:', outPath)
}

const browserExecutable = process.env.BROWSER ?? null
if (!browserExecutable) await ensureBrowser()

console.info('Đang đóng gói Remotion bundle...')
const serveUrl = await bundle({
  entryPoint: join(here, 'src/training-video/index.ts'),
  publicDir,
})

const common = {
  serveUrl,
  browserExecutable,
  timeoutInMilliseconds: 180_000,
}

const compositions = await getCompositions(serveUrl, common)
const composition = compositions.find((c) => c.id === 'RestaurantBuffetGuide')
if (!composition) throw new Error('Không tìm thấy composition RestaurantBuffetGuide')

console.info(
  `Composition: ${composition.id} · ${composition.width}x${composition.height} · ${composition.fps}fps · ${composition.durationInFrames} frames (${(composition.durationInFrames / composition.fps / 60).toFixed(2)} phút)`,
)

if (stillsOnly) {
  const stillFiles: string[] = []
  for (let i = 0; i < manifest.scenes.length; i++) {
    const sc = manifest.scenes[i]
    if (!sc) continue
    // Capture comfortably inside the scene's hold (45% through)
    const sampleFrame = sc.startFrame + Math.min(sc.durationInFrames - 15, Math.max(25, Math.round(sc.durationInFrames * 0.45)))
    const outPng = join(stillsDir, `${String(i + 1).padStart(2, '0')}-${sc.id}.png`)
    await renderStill({
      ...common,
      composition,
      frame: sampleFrame,
      inputProps: { manifest },
      output: outPng,
    })
    stillFiles.push(outPng)
    console.info(`Still ${i + 1}/${manifest.scenes.length}: ${sc.id} @ frame ${sampleFrame}`)
  }
  await makeContactSheet(stillFiles, join(outDir, 'contact-sheet.png'))
} else {
  const mp4Path = join(outDir, 'omnistock-huong-dan-nha-hang-buffet.mp4')
  const srtPath = join(outDir, 'omnistock-huong-dan-nha-hang-buffet.srt')
  writeSrt(srtPath)
  const start = Date.now()
  await renderMedia({
    ...common,
    composition,
    inputProps: { manifest },
    codec: 'h264',
    audioCodec: 'aac',
    audioBitrate: '128k',
    crf: 23,
    x264Preset: 'medium',
    pixelFormat: 'yuv420p',
    colorSpace: 'bt709',
    imageFormat: 'jpeg',
    jpegQuality: 92,
    concurrency: 4,
    outputLocation: mp4Path,
    onProgress: ({ progress }) => {
      const pct = Math.round(progress * 100)
      if (pct % 10 === 0) process.stdout.write(`\rRender: ${pct}%   `)
    },
  })
  console.info(`\nXong MP4 sau ${((Date.now() - start) / 1000).toFixed(0)}s -> ${mp4Path}`)
}
