/**
 * Đọc trang tính đầu của tệp .xlsx thành bảng chữ, ngay trong trình duyệt (docs/specs/CHN-7).
 * Không chạy công thức: chỉ lấy giá trị đã lưu sẵn trong ô.
 */

/** Tổng dung lượng sau giải nén. Tệp vài KB có thể phình ra hàng GB. */
const MOST_INFLATED = 50_000_000
const MOST_CELLS = 400_000
const MOST_COLUMNS = 300

/** Câu báo người dùng làm theo được. */
export class UnreadableFile extends Error {}

const BROKEN = 'Tệp bị hỏng hoặc không phải tệp Excel. Tải lại tệp từ sàn rồi thử lại.'
const TOO_BIG = 'Tệp quá lớn sau khi giải nén. Chọn khoảng ngày ngắn hơn rồi xuất lại.'

type Entry = { method: number; size: number; at: number }

export async function readXlsx(bytes: Uint8Array): Promise<string[][]> {
  if (typeof DecompressionStream === 'undefined') {
    throw new UnreadableFile(
      'Trình duyệt này chưa mở được tệp Excel. Mở tệp bằng Excel, chép cả bảng rồi dán vào ô bên dưới.',
    )
  }
  try {
    return await sheetOf(bytes)
  } catch (error) {
    // Tệp cụt hay sai cấu trúc thì phép đọc bên trong tự ném lỗi đủ kiểu.
    throw error instanceof UnreadableFile ? error : new UnreadableFile(BROKEN)
  }
}

async function sheetOf(bytes: Uint8Array): Promise<string[][]> {
  const entries = entriesOf(bytes)
  let left = MOST_INFLATED
  const read = async (path: string): Promise<Document | null> => {
    const entry = entries.get(path)
    if (!entry) return null
    const data = await contentOf(bytes, entry, left)
    left -= data.length
    return xmlOf(new TextDecoder().decode(data))
  }
  const path = firstSheet(await read('xl/workbook.xml'), await read('xl/_rels/workbook.xml.rels'))
  const strings = await read('xl/sharedStrings.xml')
  const shared = strings ? named(strings, 'si').map(textOf) : []
  const sheet = await read(path)
  if (!sheet) throw new UnreadableFile(BROKEN)
  return cellsIn(sheet, shared)
}

/** Mục lục nằm ở cuối tệp nén. */
function entriesOf(bytes: Uint8Array): Map<string, Entry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let end = bytes.length - 22
  const stop = Math.max(0, end - 0xffff)
  while (end >= stop && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < stop) throw new UnreadableFile(BROKEN)
  const entries = new Map<string, Entry>()
  let at = view.getUint32(end + 16, true)
  for (let i = view.getUint16(end + 10, true); i > 0; i--) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new UnreadableFile(BROKEN)
    const [name, extra, comment] = [28, 30, 32].map((o) => view.getUint16(at + o, true)) as [
      number,
      number,
      number,
    ]
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + name))
    entries.set(path, {
      method: view.getUint16(at + 10, true),
      size: view.getUint32(at + 20, true),
      at: view.getUint32(at + 42, true),
    })
    at += 46 + name + extra + comment
  }
  return entries
}

async function contentOf(bytes: Uint8Array, entry: Entry, most: number): Promise<Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const start =
    entry.at + 30 + view.getUint16(entry.at + 26, true) + view.getUint16(entry.at + 28, true)
  const packed = bytes.slice(start, start + entry.size)
  if (entry.method === 0) {
    if (packed.length > most) throw new UnreadableFile(TOO_BIG)
    return packed
  }
  if (entry.method !== 8) throw new UnreadableFile(BROKEN)
  const stream = new DecompressionStream('deflate-raw')
  const writer = stream.writable.getWriter()
  // Lỗi nén cũng hiện ở phía đọc, nên phía ghi không cần báo lần nữa.
  const ignore = () => undefined
  writer.write(packed).catch(ignore)
  writer.close().catch(ignore)
  const reader = stream.readable.getReader()
  const parts: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    if (size > most) {
      reader.cancel().catch(ignore)
      throw new UnreadableFile(TOO_BIG)
    }
    parts.push(value)
  }
  const all = new Uint8Array(size)
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

function xmlOf(text: string): Document {
  // Tệp Excel thật không có phần này; nó chỉ dùng để làm phình bộ nhớ.
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new UnreadableFile(BROKEN)
  const xml = new DOMParser().parseFromString(text, 'application/xml')
  if (named(xml, 'parsererror').length > 0) throw new UnreadableFile(BROKEN)
  return xml
}

const named = (from: Document | Element, name: string): Element[] => [
  ...from.getElementsByTagNameNS('*', name),
]

/** Chữ của một ô, bỏ phần phiên âm. */
const textOf = (el: Element) =>
  named(el, 't')
    .filter((t) => t.parentElement?.localName !== 'rPh')
    .map((t) => t.textContent)
    .join('')

/** Trang đầu tiên không bị ẩn. */
function firstSheet(book: Document | null, links: Document | null): string {
  const sheet =
    book && named(book, 'sheet').find((s) => !/hidden/i.test(s.getAttribute('state') ?? ''))
  const id = sheet && [...sheet.attributes].find((a) => a.localName === 'id' && a.prefix)?.value
  const target =
    links &&
    named(links, 'Relationship')
      .find((r) => r.getAttribute('Id') === id)
      ?.getAttribute('Target')
  if (!target) return 'xl/worksheets/sheet1.xml'
  return target.startsWith('/') ? target.slice(1) : `xl/${target}`
}

/**
 * File của TikTok Shop ghi mỗi ô trong một thẻ `row` riêng cùng số dòng, nên phải gộp theo số dòng
 * chứ không theo thẻ.
 */
function cellsIn(sheet: Document, shared: string[]): string[][] {
  const rows = new Map<number, string[]>()
  let line = 0
  let count = 0
  for (const row of named(sheet, 'row')) {
    line = Number(row.getAttribute('r')) || line + 1
    let column = -1
    for (const cell of row.children) {
      if (cell.localName !== 'c') continue
      if (++count > MOST_CELLS) throw new UnreadableFile(TOO_BIG)
      column = columnOf(cell.getAttribute('r')) ?? column + 1
      const value = cellText(cell, shared)
      if (!value || column >= MOST_COLUMNS) continue
      const cells = rows.get(line) ?? []
      cells[column] = value
      rows.set(line, cells)
    }
  }
  return [...rows].sort(([a], [b]) => a - b).map(([, cells]) => Array.from(cells, (c) => c ?? ''))
}

/** "AB12" là cột 27, tính từ 0. */
function columnOf(ref: string | null): number | undefined {
  const letters = /^[A-Z]{1,3}/.exec(ref ?? '')?.[0]
  if (!letters) return undefined
  return [...letters].reduce((sum, c) => sum * 26 + c.charCodeAt(0) - 64, 0) - 1
}

function cellText(cell: Element, shared: string[]): string {
  const type = cell.getAttribute('t')
  if (type === 'inlineStr') return textOf(cell)
  const raw = [...cell.children].find((c) => c.localName === 'v')?.textContent ?? ''
  if (type === 's') return shared[Number(raw)] ?? ''
  return raw && (type === null || type === 'n') ? numberText(raw) : raw
}

/**
 * Excel chỉ giữ 15 chữ số, nên số dài hơn viết dạng `5.76e+17` để nơi đọc biết là đã mất số cuối.
 * Số lẻ ba chữ số viết thêm một số 0, để không bị hiểu là dấu chấm hàng nghìn.
 */
function numberText(raw: string): string {
  const n = Number(raw)
  if (!Number.isFinite(n)) return raw
  if (Math.abs(n) >= 1e15) return n.toExponential()
  const text = String(n)
  return /\.\d{3}$/.test(text) ? `${text}0` : text
}
