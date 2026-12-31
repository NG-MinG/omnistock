import { getImage } from 'astro:assets'
import type { ImageMetadata } from 'astro'

const files = import.meta.glob<{ default: ImageMetadata }>('../../../docs/huong-dan/anh/*.png', {
  eager: true,
})
const shots = new Map(
  Object.entries(files).map(([path, file]) => [path.split('/').at(-1), file.default]),
)

export function shot(name: string) {
  const found = shots.get(name)
  if (!found) throw new Error(`Thiếu ảnh docs/huong-dan/anh/${name}`)
  return found
}

/** Ảnh trong bài: nhẹ theo bề rộng màn hình, bấm vào mở bản lớn để phóng to trên điện thoại. */
async function figure(name: string, alt: string, eager: boolean) {
  const src = shot(name)
  const phone = src.height > src.width
  const image = await getImage({
    src,
    format: 'webp',
    widths: phone ? [320, 585] : [480, 760, 1180, 1770],
    sizes: phone ? '17rem' : '(min-width: 60rem) 38rem, calc(100vw - 2.5rem)',
  })
  const size = `width="${src.width}" height="${src.height}"`
  const load = eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'
  return `<a class="shot${phone ? ' phone' : ''}" href="${image.src}"><img src="${image.src}" srcset="${image.srcSet.attribute}" sizes="${image.attributes.sizes}" alt="${alt}" ${size} ${load}></a>`
}

/** Ghép mỗi ảnh với các bước đứng ngay sau nó thành một khối hai cột. */
export async function withShots(html: string) {
  const pattern =
    /(?:<p>)?<img src="anh\/([^"]+)" alt="([^"]*)"[^>]*>(?:<\/p>)?\s*(<ol>[\s\S]*?<\/ol>|<p>(?!<strong>|<img)[\s\S]*?<\/p>)?/g
  const found = [...html.matchAll(pattern)]
  const blocks = await Promise.all(
    found.map(async ([, name = '', alt = '', next = ''], i) => {
      const image = await figure(name, alt, i === 0)
      return `<div class="shown">${image}${next && `<div>${next}</div>`}</div>`
    }),
  )
  let i = 0
  return html
    .replace(pattern, () => blocks[i++] ?? '')
    .replace(/<p>(?=<strong>[^<]*<\/strong><\/p>)/g, '<p class="part">')
}
