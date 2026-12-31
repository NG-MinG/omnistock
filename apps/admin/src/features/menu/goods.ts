import type { ItemMeasure, ItemView, Menu, ProductView } from '@/api/generated/api'

/** Mọi mã vạch đang dùng, để mã tạo mới không trùng. */
export const codesIn = (menu: Menu): Set<string> =>
  new Set(menu.items.flatMap((i) => i.goods?.barcodes ?? []))

/** Đơn vị hay gặp, chỉ để gợi ý khi gõ. */
export const UNITS = ['cái', 'lon', 'chai', 'gói', 'hộp', 'thùng', 'đôi', 'bộ']
export const SERVICE_UNITS = ['lần', 'giờ', 'buổi', 'suất', 'bộ']

/** Thuộc tính hay gặp của hàng nhiều loại và giá trị quen dùng, chỉ để bấm cho nhanh. */
export const AXES: Record<string, readonly string[]> = {
  Màu: ['Đen', 'Trắng', 'Xám', 'Đỏ', 'Hồng', 'Vàng', 'Xanh lá', 'Xanh dương', 'Nâu', 'Be'],
  Cỡ: ['S', 'M', 'L', 'XL', 'XXL'],
  Vị: ['Dâu', 'Cam', 'Chanh', 'Socola', 'Vani', 'Trà xanh'],
}

/** Một dòng trong danh sách hàng: mặt hàng, hàng hóa, hoặc cả sản phẩm thay cho từng biến thể. */
export type Entry = {
  id: string
  name: string
  categoryId: string
  position: number
  active: boolean
  photoId: string | null
  price: number
  /** Giá trên là cho một kg, mét, lít. */
  measure?: ItemMeasure
  /** Còn loại đắt hơn `price`. */
  upwards: boolean
  codes: string[]
} & ({ item: ItemView; product?: never } | { product: ProductView; item?: never })

export function entriesOf(menu: Menu): Entry[] {
  const items = menu.items
    .filter((i) => !i.productId)
    .map(
      (item): Entry => ({
        id: item.id,
        name: item.name,
        categoryId: item.categoryId,
        position: item.position,
        active: item.active,
        photoId: item.photoId ?? null,
        price: item.price,
        measure: item.measure ?? null,
        upwards: false,
        codes: item.goods?.barcodes ?? [],
        item,
      }),
    )
  const products = menu.products.map((product): Entry => {
    const selling = product.variants.filter((v) => v.active)
    const prices = (selling.length > 0 ? selling : product.variants).map((v) => v.price)
    const price = Math.min(...prices)
    return {
      id: product.id,
      name: product.name,
      categoryId: product.categoryId,
      position: product.position,
      active: product.active,
      photoId: product.photoId ?? null,
      price,
      upwards: Math.max(...prices) > price,
      codes: product.variants.flatMap((v) => v.barcodes),
      product,
    }
  })
  return [...items, ...products].sort((a, b) => a.position - b.position)
}
