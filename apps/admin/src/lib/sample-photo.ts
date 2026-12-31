import { byName } from '@omnistock/shared/food-icon'

/** Ảnh mẫu theo loại món. Nguồn và giấy phép từng ảnh: `src/assets/anh-mau/NGUON.md`. */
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
    'áo|váy|đầm|quần|giày|dép|túi|ba lô|cá|bia|rượu|canh|súp|miến|hủ tiếu|chả|xôi|chè|nước mắm|khăn',
  ],
  ['pho', 'phở|phở bò|phở gà'],
  ['bun', 'bún|bún bò|bún riêu|bún mọc'],
  ['buncha', 'bún chả|bún thịt nướng|bún nem|nem nướng'],
  ['mi', 'mì|mì ramen'],
  ['com', 'cơm tấm|cơm sườn|sườn nướng'],
  ['comrang', 'cơm chiên|cơm rang'],
  ['chao', 'cháo'],
  ['lau', 'lẩu'],
  ['banhmi', 'bánh mì'],
  ['trung', 'trứng ốp la|ốp la'],
  ['burger', 'burger|hamburger'],
  ['pizza', 'pizza'],
  ['goi', 'gỏi|nộm'],
  ['cahoi', 'cá hồi|cá nướng'],
  ['muc', 'mực|mực xào'],
  ['oc', 'nghêu|sò|ngao|hến'],
  ['ga', 'gà rán|gà chiên|cánh gà|đùi gà'],
  ['bittet', 'bít tết|bò bít tết|bò lúc lắc|beefsteak'],
  ['thitkho', 'thịt kho|sườn kho|heo kho'],
  ['xucxich', 'xúc xích'],
  ['caphe', 'cà phê|cafe|bạc xỉu|latte'],
  ['caphenong', 'cà phê nóng|cappuccino|cacao'],
  ['trasua', 'trà sữa|trân châu'],
  ['tra', 'trà|trà đá|trà chanh|trà tắc|trà đào'],
  ['sinhto', 'sinh tố|sữa lắc'],
  ['nuoccam', 'nước cam|cam vắt'],
  ['nuocchanh', 'nước chanh|soda chanh|chanh muối'],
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

/** Ảnh mẫu hợp với tên này, để quán chưa chụp ảnh vẫn nhận ra món khi lướt mắt. */
export function samplePhoto(name: string): SamplePhoto | null {
  const kind = kindOf(name)
  const small = files[`../assets/anh-mau/${kind}-nho.webp`]
  const large = files[`../assets/anh-mau/${kind}.webp`]
  return small && large ? { small, large } : null
}
