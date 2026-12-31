type Cell = string | number

/** Tên bắt đầu bằng = + - @ bị bảng tính hiểu là công thức, nên phải chặn. */
const cell = (value: Cell) => {
  if (typeof value === 'number') return String(value)
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

/** Dấu BOM ở đầu để Excel đọc đúng tiếng Việt. */
export const toCsv = (rows: Cell[][]) =>
  `\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`

export function downloadCsv(name: string, rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  // Vài trình duyệt chỉ bắt đầu đọc sau cú bấm.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
