import { type StoreView, useGetStoreMenu } from '@/api/generated/api'

/** Mặt hàng đang bán ở cửa hàng, để lấy ảnh, nhóm, và biết mặt hàng nào chưa ai gọi. */
export function useMenuItems(store: StoreView) {
  const menu = useGetStoreMenu(store.id).data
  return menu?.categories.flatMap((c) =>
    c.items.map((i) => ({
      id: i.id,
      name: i.name,
      photoId: i.photoId,
      price: i.price,
      category: c.name,
    })),
  )
}

export function usePhotos(store: StoreView) {
  const photos = new Map(useMenuItems(store)?.map((i) => [i.id, i.photoId]))
  return (itemId: string) => photos.get(itemId)
}

/** Dòng trong đơn chỉ giữ tên lúc bán, không giữ ID mặt hàng. Mặt hàng đã đổi tên thì về ảnh mẫu. */
export function usePhotosByName(store: StoreView) {
  const photos = new Map(useMenuItems(store)?.map((i) => [i.name, i.photoId]))
  return (name: string) => photos.get(name)
}
