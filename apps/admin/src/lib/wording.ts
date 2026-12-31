import type { MyTenantTrade } from '@/api/generated/api'

/**
 * Quán ăn nói "món, thực đơn, quán"; nơi bán lẻ nói "hàng, hàng hóa, cửa hàng" (docs/specs/TEN-8).
 * Câu chữ viết theo quán ăn, `say` đổi sang lời của ngành đang mở. Không đưa tên riêng, tên hàng
 * vào `say`: chúng là dữ liệu.
 *
 * Một tab chỉ mở một nơi bán, nên giữ ở cấp module để dùng được cả ngoài thành phần React.
 */
let trade: MyTenantTrade = 'FOOD'

export const speakAs = (next: MyTenantTrade) => {
  trade = next
}

const word = (text: string) => new RegExp(`(?<!\\p{L})${text}(?!\\p{L})`, 'giu')
const RETAIL_WORDS: [RegExp, string][] = [
  // Tenant thành "cửa hàng" thì từng nơi bán phải là "chi nhánh"; đổi trước để không đè lên nhau.
  [word('cửa hàng'), 'chi nhánh'],
  [word('nguyên liệu'), 'vật tư'],
  [word('số phần'), 'số lượng'],
  [word('(?<=(?:\\d|một)\\s)phần'), 'cái'],
  [word('gọi thêm món'), 'thêm hàng'],
  [word('gọi món'), 'thêm hàng'],
  [word('thực đơn'), 'hàng hóa'],
  [word('(?<=(?:\\d|các|mọi|từng|nhiều|những|mỗi)\\s)món'), 'mặt hàng'],
  [word('món(?= (?:này|nào|khác|đó))'), 'mặt hàng'],
  [word('món'), 'hàng'],
  [word('quán'), 'cửa hàng'],
]

export function say(text: string): string {
  if (trade === 'FOOD') return text
  return RETAIL_WORDS.reduce(
    (now, [from, to]) =>
      now.replace(from, (found) =>
        found[0] === found[0]?.toLowerCase() ? to : `${to[0]?.toUpperCase()}${to.slice(1)}`,
      ),
    text,
  )
}

/** Câu của quán ăn không đổi từng chữ được: nơi chỉ bán lẻ, không bàn không bếp, nói câu khác hẳn. */
export const sayFor = (food: string, retail: string) => (trade === 'RETAIL' ? retail : say(food))

/** Có bàn, bếp, gọi món tại bàn không. */
export const servesFood = (trade: MyTenantTrade) => trade !== 'RETAIL'
