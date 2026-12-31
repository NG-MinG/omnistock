import { byName } from '@omnistock/shared/food-icon'

/** Ảnh mẫu theo loại mặt hàng. Nguồn và giấy phép từng ảnh: `src/assets/anh-mau/NGUON.md`. */
const files = import.meta.glob<string>('../assets/anh-mau/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})

// Từ nào không có ảnh đúng thì không ghép tạm ảnh gần giống: thà để biểu tượng.
const kindOf = byName<string>([
  // Nhận ra được nhưng chưa có ảnh đúng: đứng đây để từ phía sau không chen vào.
  [
    '',
    'áo|váy|đầm|quần|giày|dép|túi|ba lô|cá|cá hồi|bia|rượu|miến|mì|bún|phở|cháo|chả|chè|trà|trà chanh|cà phê|cafe|cacao|nước mắm|nước cam|nước chanh|khăn',
  ],
  ['banhmi', 'bánh mì'],
  ['xucxich', 'xúc xích'],
  ['nuocloc', 'nước lọc|nước suối'],
  ['banhngot', 'bánh kem|bánh ngọt|tiramisu'],
  ['banhquy', 'bánh quy|cookie'],
  ['thitbo', 'thịt bò|bắp bò|nạm bò|thăn bò'],
  ['trungga', 'trứng|trứng gà|trứng vịt'],
  ['rau', 'xà lách|rau xà lách'],
  ['cachua', 'cà chua'],
  ['carot', 'cà rốt'],
  ['chanh', 'chanh|quả chanh'],
  ['duong', 'đường|đường cát|đường trắng'],
])

export type SamplePhoto = { small: string; large: string }

/** Ảnh mẫu hợp với tên này, để cửa hàng chưa chụp ảnh vẫn nhận ra mặt hàng khi lướt mắt. */
export function samplePhoto(name: string): SamplePhoto | null {
  const kind = kindOf(name)
  const small = files[`../assets/anh-mau/${kind}-nho.webp`]
  const large = files[`../assets/anh-mau/${kind}.webp`]
  return small && large ? { small, large } : null
}
