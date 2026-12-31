import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ComponentProps } from 'react'
import { postStorePlaces, type Suggestion } from '@/api/generated/api'
import { SuggestInput } from '@/components/suggest-input'
import { errorText } from '@/lib/form'
import { useSettled } from '@/lib/use-settled'

const SHORTEST = 3

type Props = Omit<ComponentProps<typeof SuggestInput>, 'suggestions' | 'onPick' | 'remote'> & {
  storeId: string
  /** Tỉnh, thành của cửa hàng, để tìm địa chỉ của khách đúng vùng. */
  region?: string
  onPick: (place: Suggestion) => void
}

/** Ô tìm địa chỉ trên bản đồ. Mỗi lần hỏi tốn tiền nên chờ ngừng gõ một nhịp. */
export function PlaceInput({ storeId, region, onPick, value, ...props }: Props) {
  const text = useSettled(value.trim(), 400)
  const found = useQuery({
    queryKey: ['store-places', storeId, region, text],
    queryFn: () => postStorePlaces(storeId, { text, region: region ?? null }),
    enabled: text.length >= SHORTEST,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const places = text.length >= SHORTEST ? (found.data ?? []) : []
  const none = found.isSuccess && !found.isPlaceholderData && text && places.length === 0
  return (
    <>
      <SuggestInput
        {...props}
        value={value}
        maxLength={200}
        remote
        suggestions={[...new Set(places.map((p) => p.label))]}
        onPick={(label) => {
          const place = places.find((p) => p.label === label)
          if (place) onPick(place)
        }}
      />
      {found.isError && <p className="text-destructive text-sm">{errorText(found.error)}</p>}
      {none && (
        <p className="text-muted-foreground text-sm">Không thấy. Gõ thêm tên phường, tỉnh.</p>
      )}
    </>
  )
}
