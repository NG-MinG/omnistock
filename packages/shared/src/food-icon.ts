import {
  Banana,
  Beef,
  Beer,
  CakeSlice,
  Carrot,
  Citrus,
  Coffee,
  Cookie,
  CookingPot,
  CupSoda,
  Drumstick,
  EggFried,
  Fish,
  Footprints,
  GlassWater,
  Ham,
  Hamburger,
  IceCreamBowl,
  LeafyGreen,
  type LucideIcon,
  Milk,
  Nut,
  Package,
  Pizza,
  Salad,
  Sandwich,
  Shell,
  Shirt,
  ShoppingBag,
  Shrimp,
  Soup,
  Wheat,
  Wine,
} from 'lucide-react'

/** Từ có dấu, vì "bò" với "bơ", "cá" với "cà" bỏ dấu đi thì lẫn nhau. */
const WORDS: [LucideIcon, string][] = [
  [Soup, 'phở|bún|mì|miến|hủ tiếu|cháo|canh|súp|cơm|bánh canh|bánh phở'],
  [CookingPot, 'lẩu|nồi|kho tộ'],
  [Salad, 'gỏi|nộm|salad|cuốn|cơm chay'],
  [EggFried, 'bánh xèo|bánh khọt|trứng|ốp la'],
  [Sandwich, 'bánh mì|sandwich'],
  [Hamburger, 'burger|hamburger'],
  [Pizza, 'pizza'],
  [Beef, 'bò|thịt|heo|lợn|sườn|bê|dê|bắp bò|giò heo'],
  [Drumstick, 'gà|vịt|chim|cánh gà'],
  [Ham, 'chả|giò|nem|xúc xích|lạp xưởng'],
  [Shrimp, 'tôm|hải sản|cua|ghẹ'],
  [Fish, 'cá|mực|lươn'],
  [Shell, 'ốc|nghêu|sò|hến|hàu'],
  [Coffee, 'cà phê|cafe|cacao|bạc xỉu|latte|espresso|cappuccino'],
  [CupSoda, 'trà sữa|soda|nước ngọt|coca|pepsi|sinh tố|trân châu'],
  [GlassWater, 'trà|nước|nước suối|nước cam|nước ép'],
  [Beer, 'bia'],
  [Wine, 'rượu|vang|cocktail'],
  [Milk, 'sữa|sữa tươi|nước cốt dừa|sữa chua'],
  [IceCreamBowl, 'kem|chè'],
  [CakeSlice, 'bánh ngọt|bánh kem|bánh flan'],
  [LeafyGreen, 'rau|cải|xà lách|hành|húng|bắp cải'],
  [Carrot, 'cà rốt|khoai|củ|cà chua|ớt|tỏi'],
  [Citrus, 'chanh|cam|quýt|bưởi'],
  [Banana, 'chuối|trái cây|hoa quả'],
  [Nut, 'đậu|lạc|hạt|điều'],
  [Wheat, 'gạo|bột|nếp|xôi'],
  [Shirt, 'áo|áo thun|váy|đầm|quần'],
  [Footprints, 'giày|dép|tất|vớ'],
  [ShoppingBag, 'túi|ba lô|ví'],
  [Cookie, 'bánh quy|bánh gói|kẹo|snack'],
  [Package, 'thùng|hộp|lốc'],
]

/**
 * Tìm loại mặt hàng theo tên. Từ đứng trước thắng: "Bún bò" là tô bún, "Bắp bò nấu bún" là thịt bò. Cùng
 * chỗ thì cụm dài hơn thắng: "Trà sữa" không phải "Trà".
 */
export function byName<T>(kinds: [T, string][]): (name: string) => T | null {
  const words = kinds.flatMap(([kind, list]) => list.split('|').map((word) => ({ kind, word })))
  return (name) => {
    const text = ` ${name
      .normalize('NFC')
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')} `
    let best: { at: number; length: number; kind: T } | null = null
    for (const { kind, word } of words) {
      const at = text.indexOf(` ${word} `)
      if (at < 0) continue
      if (!best || at < best.at || (at === best.at && word.length > best.length)) {
        best = { at, length: word.length, kind }
      }
    }
    return best?.kind ?? null
  }
}

/** Hình gợi nhớ theo tên. */
export const foodIcon = byName(WORDS)
