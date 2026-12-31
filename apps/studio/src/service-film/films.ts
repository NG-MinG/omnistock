import type { Chapter, Line } from './script.ts'
import { CHAPTERS } from './script.ts'
import { CASHIER } from './roles/cashier.ts'
import { GUEST } from './roles/guest.ts'
import { KITCHEN } from './roles/kitchen.ts'
import { MANAGER } from './roles/manager.ts'
import { WAITER } from './roles/waiter.ts'

/** Một màn hình đứng yên, lấy ở giây thứ mấy của cảnh nào. */
export type Still = { scene: string; who: 'desk' | 'phone'; ms: number }
export type Film = {
  /** Tên tệp trong apps/landing: media, ảnh bìa, mục lục, và đường dẫn. */
  id: string
  chapters: Chapter[]
  /** Hai màn hình nằm sau chữ mở đầu và kết. */
  behind: [Still, Still]
}
const still = (scene: string, who: Still['who'], ms = 1200): Still => ({ scene, who, ms })

/** Phim tổng quan, rồi mỗi vai một phim. Mã cảnh, mã chương không trùng nhau giữa các phim. */
export const FILMS: Film[] = [
  { id: 'buffet-service', chapters: CHAPTERS, behind: [still('them-gio', 'desk'), still('khach-goi', 'phone')] },
  { id: 'waiter', chapters: WAITER, behind: [still('pv-so-do', 'phone'), still('pv-goi-mon', 'phone', 9000)] },
  { id: 'cashier', chapters: CASHIER, behind: [still('tn-kiem-bill', 'desk'), still('tn-giam-gia', 'phone')] },
  { id: 'kitchen', chapters: KITCHEN, behind: [still('bp-man-hinh', 'desk'), still('bp-nau-xong', 'phone')] },
  { id: 'manager', chapters: MANAGER, behind: [still('ql-trong-ngay', 'desk'), still('ql-san', 'desk')] },
  { id: 'guest', chapters: GUEST, behind: [still('kh-ve', 'phone'), still('kh-theo-doi', 'phone', 9000)] },
]

export const filmOf = (id: string) => {
  const film = FILMS.find((f) => f.id === id)
  if (!film) throw new Error(`Không có phim ${id}. Có: ${FILMS.map((f) => f.id).join(', ')}`)
  return film
}

export const SCENES = FILMS.flatMap((f) => f.chapters.flatMap((c) => c.scenes))
const ids = [...SCENES, ...FILMS.flatMap((f) => f.chapters)].map((x) => x.id)
const twice = ids.find((id, i) => ids.indexOf(id) !== i)
if (twice) throw new Error(`Mã ${twice} dùng hai lần`)

/** Mọi câu phải đọc: câu dẫn của chương, câu dẫn của cảnh, rồi các câu trong cảnh. */
export const SPEECH: { id: string; lines: Line[] }[] = FILMS.flatMap((f) => f.chapters).flatMap((c) => [
  ...(c.lead ? [{ id: `chuong-${c.id}`, lines: [c.lead] }] : []),
  ...c.scenes.flatMap((s) => [...(s.lead ? [{ id: `dan-${s.id}`, lines: [s.lead] }] : []), { id: s.id, lines: s.lines }]),
])
