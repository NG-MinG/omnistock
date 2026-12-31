/** Nén bề mặt đã nướng rồi đưa vào apps/landing/public/stalls: bản lớn cho máy tính, bản "-s" cho điện thoại. */
import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const from = join(import.meta.dirname, '../nuong')
const to = join(import.meta.dirname, '../../landing/public/stalls')
mkdirSync(to, { recursive: true })
await Promise.all(
  readdirSync(from).map(async (file) => {
    if (file.endsWith('.bin')) return copyFileSync(join(from, file), join(to, file))
    const name = /^([a-z]+-(?:wall|top|goods))\.png$/.exec(file)?.[1]
    if (!name) return
    const goods = name.includes('goods')
    const image = sharp(join(from, file)).removeAlpha()
    const { width = 0 } = await image.metadata()
    await image.clone().webp({ quality: goods ? 80 : 74, effort: 6 }).toFile(join(to, `${name}.webp`))
    await image.resize(Math.round(width / 2)).webp({ quality: 72, effort: 6 }).toFile(join(to, `${name}-s.webp`))
  }),
)
