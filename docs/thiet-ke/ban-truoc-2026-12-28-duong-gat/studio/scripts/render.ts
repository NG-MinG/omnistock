/**
 * Dựng phim và ảnh tĩnh cho trang giới thiệu từ ảnh chụp ở phoi/ (chạy scripts/shoot-all.sh trước).
 *   pnpm render                      mọi thứ
 *   pnpm render Channels trades      chỉ vài phần
 *   pnpm render --look Day 0 120     chụp vài khung hình ra xem/ để kiểm bằng mắt
 * BROWSER=<đường dẫn> để dùng trình duyệt có sẵn thay vì tải bản riêng của Remotion.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '@remotion/bundler'
import { ensureBrowser, getCompositions, renderMedia, renderStill } from '@remotion/renderer'
import sharp from 'sharp'

const here = join(import.meta.dirname, '..')
const plates = join(here, 'phoi')
const stills = join(here, '../landing/src/scenes')
const films = join(here, '../landing/public/media')
const looks = join(here, 'xem')
for (const d of [stills, films, looks]) mkdirSync(d, { recursive: true })

const args = process.argv.slice(2)
const look = args[0] === '--look'
if (look) args.shift()
const wanted = (name: string) => !args.length || args.includes(name)

const TRADES = ['grocery', 'noodle', 'cafe', 'fashion', 'cosmetics', 'salon']
if (!look && wanted('trades')) {
  await Promise.all(
    TRADES.map((t) => sharp(join(plates, `${t}.png`)).webp({ quality: 88 }).toFile(join(stills, `${t}.webp`))),
  )
  console.info('Đã đổi ảnh sáu nghề')
}

/** `scale`: cỡ phim so với ảnh gốc. `crf`: số lớn hơn là nhẹ hơn. `poster`: khung làm ảnh tĩnh. */
const recipes: Record<string, { file: string; scale: number; crf: number; poster: number }> = {
  Day: { file: 'counter-day', scale: 1, crf: 0, poster: 0 },
  DayTall: { file: 'counter-day-tall', scale: 1, crf: 0, poster: 0 },
  Night: { file: 'counter-night', scale: 0.8, crf: 26, poster: 134 },
  NightTall: { file: 'counter-night-tall', scale: 0.7, crf: 28, poster: 134 },
  Channels: { file: 'channels', scale: 0.8, crf: 25, poster: 0 },
}

const browserExecutable = process.env.BROWSER ?? null
if (!browserExecutable) await ensureBrowser()
const serveUrl = await bundle({ entryPoint: join(here, 'src/index.ts'), publicDir: plates })
const common = { serveUrl, browserExecutable, timeoutInMilliseconds: 120_000 }
const all = await getCompositions(serveUrl, common)

if (look) {
  const [id, ...frames] = args
  const composition = all.find((c) => c.id === id)
  if (!composition) throw new Error(`Không có cảnh ${id}`)
  for (const f of frames.length ? frames : ['0']) {
    await renderStill({ ...common, composition, frame: Number(f), output: join(looks, `${id}-${f}.png`) })
  }
} else {
  for (const composition of all.filter((c) => wanted(c.id))) {
    const start = Date.now()
    const raw = join(looks, `${composition.id}.png`)
    const recipe = recipes[composition.id]
    await renderStill({ ...common, composition, frame: recipe?.poster ?? 0, output: raw })
    if (recipe) {
      await sharp(raw).webp({ quality: 88 }).toFile(join(stills, `${recipe.file}.webp`))
      if (composition.durationInFrames > 1) await renderMedia({
        ...common,
        composition,
        scale: recipe.scale,
        codec: 'h264',
        crf: recipe.crf,
        x264Preset: 'veryslow',
        pixelFormat: 'yuv420p',
        colorSpace: 'bt709',
        imageFormat: 'jpeg',
        jpegQuality: 95,
        muted: true,
        concurrency: 4,
        outputLocation: join(films, `${recipe.file}.mp4`),
      })
    } else {
      await sharp(raw).jpeg({ quality: 86, mozjpeg: true }).toFile(join(here, '../landing/public/share.jpg'))
    }
    console.info(composition.id, `${((Date.now() - start) / 1000).toFixed(0)} giây`)
  }
}
