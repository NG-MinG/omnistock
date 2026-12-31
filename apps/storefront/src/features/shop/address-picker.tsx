import { formatKm, formatVnd } from '@omnistock/shared/format'
import { ApiError } from '@omnistock/shared/request'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { MapPin } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type DeliveryQuote, postDeliveryQuote, postShopPlaces } from '@/api/generated/api'
import { Button } from '@/components/button'
import { TextField } from '@/components/fields'

const SHORTEST = 3
/** Chờ khách ngừng gõ, vì mỗi lần hỏi bản đồ đều tốn tiền của cửa hàng. */
const PAUSE = 400

type Props = {
  /** Nơi nhận địa chỉ khách gõ. */
  provider: string | null | undefined
  phone: string | null | undefined
  quote: DeliveryQuote | undefined
  free: boolean
  problem: string | undefined
  /** `typed` là chữ khách đang gõ, để không phải gõ lại khi bản đồ hỏng. */
  onQuote: (quote: DeliveryQuote | undefined, typed: string) => void
}

/** Khách tìm địa chỉ, chọn một gợi ý, thấy ngay quãng đường và phí giao. */
export function AddressPicker({ provider, phone, quote, free, problem, onQuote }: Props) {
  const [text, setText] = useState('')
  const asked = useSettled(text.trim())
  const [picked, setPicked] = useState<{ id: string; label: string }>()
  const [measuring, setMeasuring] = useState(false)
  const [refused, setRefused] = useState<string>()
  // Khách đổi ý giữa chừng thì câu trả lời của lần chọn cũ phải bỏ.
  const turn = useRef(0)

  const found = useQuery({
    queryKey: ['places', asked],
    queryFn: () => postShopPlaces({ text: asked }),
    enabled: !quote && !picked && asked.length >= SHORTEST,
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  })
  const unmeasured = found.data?.unmeasured
  const report = useRef(onQuote)
  report.current = onQuote
  useEffect(() => {
    if (unmeasured && !quote) report.current(unmeasured, asked)
  }, [unmeasured, quote, asked])

  async function measure(place: { id: string; label: string }) {
    const mine = ++turn.current
    setPicked(place)
    setText(place.label)
    setRefused(undefined)
    setMeasuring(true)
    try {
      const answer = await postDeliveryQuote({ placeId: place.id })
      if (mine === turn.current) onQuote(answer, place.label)
    } catch (error) {
      if (mine !== turn.current) return
      // Bị từ chối thì chọn lại; mất mạng thì giữ địa chỉ và cho thử lại.
      if (error instanceof ApiError && error.code) {
        setPicked(undefined)
        setRefused(error.message)
      } else {
        setRefused('Chưa hỏi được phí giao. Kiểm tra mạng rồi thử lại.')
      }
    } finally {
      if (mine === turn.current) setMeasuring(false)
    }
  }

  if (quote?.metres != null) {
    return (
      <section aria-label="Địa chỉ giao" className="grid gap-2">
        <p className="font-medium">Địa chỉ giao</p>
        <div className="flex items-start gap-3 rounded-lg border border-line-strong px-3 py-2.5">
          <MapPin aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
          <p className="min-w-0 flex-1 break-words" role="status">
            {quote.address}
            <span className="block text-muted-foreground text-sm tabular-nums">
              {formatKm(quote.metres)},{' '}
              {free || !quote.fee ? 'miễn phí giao' : formatVnd(quote.fee)}
            </span>
          </p>
          <button
            type="button"
            className="-my-1 min-h-11 shrink-0 px-2 font-medium text-primary"
            onClick={() => {
              setPicked(undefined)
              setText('')
              onQuote(undefined, '')
            }}
          >
            Đổi
          </button>
        </div>
      </section>
    )
  }

  const places = !picked && asked.length >= SHORTEST ? (found.data?.places ?? []) : []
  const none = found.isSuccess && !found.isPlaceholderData && !picked && places.length === 0
  return (
    <div className="grid gap-2">
      <TextField
        field="address"
        label="Địa chỉ giao"
        placeholder="227 Nguyễn Văn Cừ"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={200}
        value={text}
        problem={refused ?? problem}
        onText={(next) => {
          turn.current++
          setText(next)
          setPicked(undefined)
          setMeasuring(false)
          setRefused(undefined)
          onQuote(undefined, next) // gõ lại là đang sửa: gỡ câu báo thiếu
        }}
      />
      <p role="status" className="text-muted-foreground text-sm">
        {measuring
          ? 'Đang tính phí giao…'
          : places.length > 0
            ? 'Chọn địa chỉ đúng nhất, rồi ghi thêm số nhà, tầng.'
            : none && asked
              ? 'Không tìm thấy. Thử tên đường và phường.'
              : provider && `Địa chỉ được gửi cho ${provider} để tính quãng đường.`}
      </p>
      {places.length > 0 && (
        <ul aria-label="Gợi ý địa chỉ" className="divide-y rounded-lg border border-line-strong">
          {places.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left"
                onClick={() => void measure(p)}
              >
                <MapPin aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{p.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {none && asked && phone && (
        <a href={`tel:${phone}`} className="w-fit font-medium text-primary">
          Gọi cửa hàng {phone}
        </a>
      )}
      {picked && refused && (
        <Button className="justify-self-start" onClick={() => void measure(picked)}>
          Thử lại
        </Button>
      )}
      {found.isError && (
        <Button className="justify-self-start" onClick={() => void found.refetch()}>
          Tìm lại
        </Button>
      )}
    </div>
  )
}

function useSettled(value: string) {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE)
    return () => clearTimeout(timer)
  }, [value])
  return settled
}
