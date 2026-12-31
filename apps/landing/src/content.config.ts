import { defineCollection } from 'astro:content'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Loader } from 'astro/loaders'
import { z } from 'astro/zod'
import { anchorOf, guides, pathOf } from './guides'

const folder = new URL('../../../docs/huong-dan/', import.meta.url)

/** Đổi link sang đường dẫn web. Còn link trỏ vào tài liệu nội bộ thì dừng đóng gói. */
function forWeb(file: string, text: string) {
  const slugs = new Map<string, string>(guides.map((g) => [g.file, g.slug]))
  return text
    .replace(/\n\*Đặc tả: [^\n]*\n?$/, '\n')
    .replace(/\]\(([^)]+)\)/g, (whole, target: string) => {
      if (target.startsWith('anh/')) return whole
      const [name = '', anchor] = target.split('.md')
      const slug = slugs.get(name)
      if (!slug) throw new Error(`${file}: "${target}" không có trên trang giới thiệu`)
      if (!anchor) return `](${pathOf(slug)})`
      if (!/^#\d+-/.test(anchor)) throw new Error(`${file}: "${target}" phải trỏ vào mục có số`)
      return `](${pathOf(slug)}#${anchorOf(anchor.slice(1), 0)})`
    })
    .replace(/!\[([^\]]*)\]\((anh\/[^)]+)\)/g, '<img src="$2" alt="$1">')
}

type Rendered = Awaited<ReturnType<Parameters<Loader['load']>[0]['renderMarkdown']>>

function withAnchors(rendered: Rendered): Rendered {
  const headings = rendered.metadata?.headings ?? []
  let html = rendered.html
  const renamed = headings.map((h, i) => {
    const slug = anchorOf(h.slug, i)
    html = html.replace(`id="${h.slug}"`, `id="${slug}"`)
    return { ...h, slug }
  })
  return { ...rendered, html, metadata: { ...rendered.metadata, headings: renamed } }
}

function section(readme: string, heading: string) {
  const body = readme.split(`\n## ${heading}\n`)[1]?.split('\n## ')[0]
  if (!body) throw new Error(`README.md: thiếu mục "${heading}"`)
  return body
}

const fromDocs: Loader = {
  name: 'guides',
  async load({ store, renderMarkdown, watcher, logger }) {
    const load = async () => {
      const read = (name: string) => readFile(new URL(`${name}.md`, folder), 'utf8')
      const readme = await read('README')
      const texts = [
        ['one-day', 'Một ngày ở cửa hàng', section(readme, 'Một ngày ở cửa hàng')],
        ['not-yet', 'Chưa làm được', section(readme, 'Chưa làm được')],
      ]
      for (const { file, slug } of guides) {
        const [first = '', ...rest] = (await read(file)).split('\n')
        texts.push([slug, first.replace(/^# \d+\. /, ''), rest.join('\n')])
      }
      store.clear()
      for (const [id = '', title, body = ''] of texts) {
        const rendered = await renderMarkdown(forWeb(id, body))
        store.set({ id, data: { title }, rendered: withAnchors(rendered) })
      }
    }
    await load()
    watcher?.add(fileURLToPath(folder))
    watcher?.on('change', (path) => {
      if (path.startsWith(fileURLToPath(folder)) && path.endsWith('.md')) {
        load().catch((e) => logger.error(String(e)))
      }
    })
  },
}

export const collections = {
  guide: defineCollection({ loader: fromDocs, schema: z.object({ title: z.string() }) }),
}
