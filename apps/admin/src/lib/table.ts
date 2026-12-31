/** Đọc bảng người dùng chép từ Excel, dùng chung cho mọi màn nhập từ tệp. */
export const MAX_ROWS = 500

/** Một dòng không thêm được, và vì sao. */
export type Left = { line: number; name: string; why: string }

export const tidy = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim()
export const short = (text: string) => (text.length > 20 ? `${text.slice(0, 20).trim()}…` : text)
/** Máy Mac và Windows gõ dấu ra chuỗi khác nhau, nên phải đưa về một dạng trước khi so. */
export const sameKey = (text: string) => tidy(text).toLocaleLowerCase('vi')

/** Ô chép từ bảng tính cách nhau bằng tab; tệp CSV thì tùy máy là phẩy hoặc chấm phẩy. */
export function cellsOf(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, '')
  const firstLine = source.slice(0, source.search(/\r|\n|$/)).replace(/"[^"]*"/g, '')
  const mark = ['\t', ';', ','].find((m) => firstLine.includes(m)) ?? '\t'
  const rows: string[][] = [[]]
  let cell = ''
  let quoted = false
  const endCell = () => {
    rows.at(-1)?.push(cell)
    cell = ''
  }
  for (let i = 0; i < source.length; i++) {
    const c = source[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (source[i + 1] === '"') {
        cell += '"'
        i++
      } else quoted = false
    } else if (c === '"' && cell === '') quoted = true
    else if (c === mark) endCell()
    else if (c === '\n') {
      endCell()
      rows.push([])
    } else if (c !== '\r') cell += c
  }
  endCell()
  return rows
}

type Row = { line: number; cells: string[] }
type Shape<F extends string> = {
  /** Tên cột người dùng hay viết, chữ thường. */
  headings: Record<string, F>
  /** Thứ tự cột khi bảng không có dòng tiêu đề. */
  order: readonly F[]
  /** Tên cột để báo lỗi, cùng thứ tự với `order`. */
  labels: readonly string[]
  /** Các cột đầu của `order` mà bảng nào cũng phải có. */
  required: readonly F[]
  /** "món", "nguyên liệu": để câu báo nói đúng thứ đang nhập. */
  things: string
}

/** Tìm dòng tiêu đề và thứ tự cột. Trả một câu nếu cả bảng không dùng được. */
export function tableOf<F extends string>(
  text: string,
  { headings, order, labels, required, things }: Shape<F>,
): { fields: (F | undefined)[]; body: Row[] } | string {
  const rows = cellsOf(text)
    .map((cells, i) => ({ line: i + 1, cells: cells.map((c) => c.replace(/^'(?=[=+\-@])/, '')) }))
    .filter((r) => r.cells.some((c) => c.trim()))
  const first = rows[0]
  if (!first) return 'Chưa có dòng nào. Chép cả bảng trong Excel rồi dán vào đây.'

  const named = first.cells.map((c) => headings[sameKey(c).replace(/\s*[*:]$/, '')])
  const titled = named.filter(Boolean).length >= 2
  const fields: readonly (F | undefined)[] = titled ? named : order
  const nameOf = (field: F) => labels[order.indexOf(field)]
  const missing = required.filter((f) => !fields.includes(f))
  if (missing.length > 0) return `Thiếu cột ${missing.map(nameOf).join(', ')}.`
  if (!titled && first.cells.length < required.length) {
    return `Cần ít nhất ba cột: ${required.map(nameOf).join(', ')}. Hãy chép cả bảng, không chép một cột.`
  }
  const body = titled ? rows.slice(1) : rows
  if (body.length === 0) return `Bảng chỉ có dòng tiêu đề, chưa có ${things} nào.`
  if (body.length > MAX_ROWS) {
    return `Bảng có ${body.length} dòng. Mỗi lần nhập tối đa ${MAX_ROWS} dòng, hãy chia ra.`
  }
  return { fields: [...fields], body }
}

/** Số tiền lớn nhất máy chủ nhận cho một khoản. */
export const MAX_AMOUNT = 1_000_000_000

/** Số viết đúng kiểu của máy chủ. Excel hay bỏ mất số 0 ở đầu nên thêm lại. */
export function phoneOf(text: string): string | null {
  const plain = text.replace(/[\s.()-]/g, '').replace(/^(\+84|84(?=\d{9}$))/, '0')
  const digits = /^[1-9]\d{8}$/.test(plain) ? `0${plain}` : plain
  return /^0\d{8,10}$/.test(digits) ? digits : null
}

/** Số tiền nguyên, hoặc lý do không đọc được. */
export function moneyOf(text: string): number | string {
  const plain = text.replace(/\s|₫|đ$/giu, '')
  if (!plain || plain === '-') return 0
  if (!/^\d+$/.test(plain) && !/^[1-9]\d{0,2}(\.\d{3})+$/.test(plain)) {
    if (!/^[1-9]\d{0,2}(,\d{3})+$/.test(plain)) return `Không đọc được số tiền “${short(plain)}”`
  }
  const amount = Number(plain.replace(/\D/g, ''))
  return amount <= MAX_AMOUNT ? amount : 'Số tiền quá lớn'
}

/** Đọc tệp thành chữ. Trả lỗi bằng câu người dùng làm theo được. */
export function decode(bytes: Uint8Array): { text: string } | { problem: string } {
  const starts = (...head: number[]) => head.every((b, i) => bytes[i] === b)
  if (starts(0x50, 0x4b) || starts(0xd0, 0xcf)) {
    return { problem: 'Đây là tệp Excel. Mở tệp, chép cả bảng rồi dán vào ô bên dưới.' }
  }
  try {
    const kind = starts(0xff, 0xfe) ? 'utf-16le' : starts(0xfe, 0xff) ? 'utf-16be' : 'utf-8'
    const text = new TextDecoder(kind, { fatal: true }).decode(bytes)
    if (text.includes('\0')) return { problem: 'Tệp này không phải bảng chữ.' }
    return { text }
  } catch {
    return {
      problem:
        'Tệp lưu sai kiểu chữ nên mất dấu tiếng Việt. Trong Excel chọn “CSV UTF-8”, hoặc chép bảng rồi dán.',
    }
  }
}
