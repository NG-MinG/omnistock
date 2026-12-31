export const MAX_BARCODES = 5

/** Số kiểm của mã 13 số: vị trí chẵn nhân 3. */
function checkDigit(twelve: string): string {
  const sum = [...twelve].reduce((all, d, i) => all + Number(d) * (i % 2 === 0 ? 1 : 3), 0)
  return String((10 - (sum % 10)) % 10)
}

export const isEan13 = (code: string) =>
  /^\d{13}$/.test(code) && checkDigit(code.slice(0, 12)) === code[12]

/** Mã cho hàng không có mã sẵn. Bắt đầu bằng 2 là dải dùng trong nội bộ cửa hàng. */
export function internalCode(taken: ReadonlySet<string>): string {
  for (;;) {
    const digits = [...crypto.getRandomValues(new Uint32Array(11))].map((n) => n % 10).join('')
    const code = `2${digits}${checkDigit(`2${digits}`)}`
    if (!taken.has(code)) return code
  }
}

/** Ô nhập chứa nhiều mã cách nhau bằng khoảng trắng hoặc dấu phẩy. */
export const splitCodes = (text: string): string[] => text.split(/[\s,;]+/).filter(Boolean)

/** Câu báo lỗi; undefined là được. */
export function codesProblem(codes: string[]): string | undefined {
  if (codes.length > MAX_BARCODES) return `Tối đa ${MAX_BARCODES} mã`
  if (new Set(codes).size < codes.length) return 'Mã bị lặp'
  const wrong = codes.find((c) => !/^[!-~]{3,48}$/.test(c))
  return wrong ? `Mã ${wrong} chưa đúng: 3 đến 48 ký tự, không dấu` : undefined
}

const LEFT = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
]
const PARITY = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
]
const invert = (bits: string) => [...bits].map((b) => (b === '0' ? '1' : '0')).join('')
const reverse = (bits: string) => [...bits].reverse().join('')

/** 95 vạch của mã EAN-13, '1' là vạch đen. */
export function ean13Bits(code: string): string {
  const left = (digit: string) => LEFT[Number(digit)] ?? ''
  const parity = PARITY[Number(code[0])] ?? ''
  const first = [...code.slice(1, 7)]
    .map((d, i) => (parity[i] === 'L' ? left(d) : reverse(invert(left(d)))))
    .join('')
  const second = [...code.slice(7)].map((d) => invert(left(d))).join('')
  return `101${first}01010${second}101`
}

/** Bề rộng vạch đen, trắng xen kẽ của 103 ký hiệu Code 128, rồi ba mã mở đầu A, B, C. */
export const CODE_128 =
  '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232'.split(
    ' ',
  )
const START_B = 104
const STOP = '2331112'

/** Code 128 bảng B: mọi ký tự ASCII in được, dùng cho mã không phải 13 số. */
export function code128Bits(code: string): string {
  const values = [...code].map((c) => c.charCodeAt(0) - 32)
  const check = values.reduce((sum, v, i) => sum + v * (i + 1), START_B) % 103
  return [...[START_B, ...values, check].map((v) => CODE_128[v] ?? ''), STOP]
    .map((widths) =>
      [...widths].map((w, i) => (i % 2 === 0 ? '1' : '0').repeat(Number(w))).join(''),
    )
    .join('')
}
