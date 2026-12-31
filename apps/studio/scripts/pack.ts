/**
 * Nén bề mặt đã nướng rồi đưa vào apps/landing/public/stalls.
 * Bản lớn cho máy tính, bản "-s" cho điện thoại. Bản "-toi" (chỉ đèn viền) hiện chưa đầy một giây nên nén mạnh.
 */
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const from = join(import.meta.dirname, '../nuong')
const to = join(import.meta.dirname, '../../landing/public/stalls')
mkdirSync(to, { recursive: true })
await Promise.all(
  readdirSync(from).map(async (file) => {
    if (file.endsWith('.bin')) return copyFileSync(join(from, file), join(to, file))
    const [, name, part, dark] = /^([a-z]+)-(wall|top|goods)(-toi)?\.png$/.exec(file) ?? []
    if (!name || !part) return
    const image = sharp(join(from, file)).removeAlpha()
    const { width = 0 } = await image.metadata()
    const save = (share: number, quality: number, tail: string) =>
      image
        .clone()
        .resize(Math.round(width * share))
        .webp({ quality, effort: 6 })
        .toFile(join(to, `${name}-${part}${dark ?? ''}${tail}.webp`))
    if (dark) return Promise.all([save(0.5, 60, ''), save(0.25, 58, '-s')])
    const goods = part === 'goods'
    return Promise.all([save(goods ? 1 : 0.75, goods ? 80 : 78, ''), save(goods ? 0.5 : 0.375, 74, '-s')])
  }),
)
