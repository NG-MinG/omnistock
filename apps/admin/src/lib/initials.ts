/** "Nguyễn Thị Lan" -> "NL": họ và tên gọi. Email thì lấy chữ đầu. */
export function initials(name: string): string {
  // Bỏ phần ghi thêm trong ngoặc: "Lan (quản lý)".
  const bare = name.replace(/\(.*/, '').trim() || name.trim()
  const words = (bare.includes('@') ? bare.slice(0, 1) : bare).split(/\s+/)
  const [first, last] = [words[0], words.length > 1 ? words.at(-1) : undefined]
  return [first, last].map((w) => (w ? ([...w.normalize('NFC')][0] ?? '') : '')).join('')
}
