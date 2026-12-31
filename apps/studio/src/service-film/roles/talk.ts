import type { Layout, Line, Role, Scene } from '../script.ts'

const DIGITS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

/** Ba chữ số; `full` khi đứng sau hàng lớn hơn, để 2.005 đọc đủ "không trăm linh năm". */
function triple(n: number, full: boolean) {
  const [h, t, u] = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10]
  const words: string[] = []
  if (h || full) words.push(`${DIGITS[h]} trăm`)
  if (t === 1) words.push('mười')
  else if (t) words.push(`${DIGITS[t]} mươi`)
  else if (u && words.length) words.push('linh')
  if (u) words.push(u === 1 && t > 1 ? 'mốt' : u === 5 && t ? 'lăm' : (DIGITS[u] ?? ''))
  return words.join(' ')
}

export function numberWords(n: number) {
  if (n === 0) return 'không'
  const parts: string[] = []
  for (const [size, name] of [[1_000_000, 'triệu'], [1000, 'nghìn'], [1, '']] as const) {
    const part = Math.floor(n / size) % 1000
    if (part) parts.push(`${triple(part, parts.length > 0)} ${name}`.trim())
  }
  return parts.join(' ')
}

/** Cách đọc: giọng máy đọc sai chữ viết tắt, tiếng Anh và con số, nên viết hẳn ra. */
export const aloud = (text: string) =>
  text
    .replace(/buffet/g, 'búp phê')
    .replace(/QR/g, 'quy a')
    .replace(/OTP/g, 'ô tê pê')
    .replace(/(\d{1,2}):(\d{2})/g, (_, h, m) => `${numberWords(Number(h))} giờ ${numberWords(Number(m))}`)
    .replace(/\d[\d.]*\d|\d/g, (n) => numberWords(Number(n.replaceAll('.', ''))))

export const say = (text: string): Line => {
  const words = aloud(text)
  return words === text ? { text } : { text, say: words }
}

/** Cảnh quay của một vai: câu dẫn trước, rồi từng câu đi cùng thao tác. */
export const by =
  (role: Role, who: string, layout: Layout) =>
  (id: string, title: string, lead: string, lines: string[], other: { layout?: Layout; who?: string } = {}): Scene => ({
    id,
    role,
    who: other.who ?? who,
    title,
    layout: other.layout ?? layout,
    lead: say(lead),
    lines: lines.map(say),
  })

/** Cảnh chỉ có chữ: mở đầu và kết. */
export const words = (role: Role, id: string, title: string, lines: string[]): Scene => ({
  id,
  role,
  who: '',
  title,
  layout: 'title',
  lines: lines.map(say),
})
