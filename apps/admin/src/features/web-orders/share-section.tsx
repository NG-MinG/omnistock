import { useQuery } from '@tanstack/react-query'
import { Copy } from 'lucide-react'
import { useState } from 'react'
import { type StoreView, useGetStoreMenu } from '@/api/generated/api'
import { ChoiceGrid } from '@/components/choice-grid'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { PickOne } from '@/components/pick-one'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { menuOn } from '@/features/selling/source'
import { readConfig } from '@/lib/config'
import { QrCode } from './qr-code'

const PLACES = [
  { value: 'WEB', label: 'Web' },
  { value: 'FACEBOOK', label: 'Facebook' },
  { value: 'ZALO', label: 'Zalo' },
] as const
type Place = (typeof PLACES)[number]['value']
const ALL = 'ALL'

/**
 * Đường dẫn riêng cho từng nơi đăng, để đơn mang đúng kênh và giá (docs/specs/CHN-9). `/s/…` có thẻ
 * xem trước khi dán vào bài đăng, tin nhắn; mã QR thì vào thẳng trang.
 */
export function ShareSection(props: { store: StoreView; code: string; onReplace: () => void }) {
  const { store, code, onReplace } = props
  const config = useQuery({ queryKey: ['config'], queryFn: readConfig, staleTime: Infinity })
  const menu = useGetStoreMenu(store.id)
  const [place, setPlace] = useState<Place>('WEB')
  const [picked, setPicked] = useState(ALL)
  const origin = config.data?.orderingUrl
  if (!origin) return null
  const items = (menu.data ? menuOn(menu.data, place).categories : []).flatMap((c) =>
    c.items.map((i) => ({ value: i.id, label: i.name, group: c.name })),
  )
  // Mặt hàng không bán ở nơi vừa chọn thì trở về cả trang, không đưa khách tới mặt hàng không có.
  const item = items.some((i) => i.value === picked) ? picked : ALL
  const extra = [
    ...(place === 'WEB' ? [] : [`from=${place.toLowerCase()}`]),
    ...(item === ALL ? [] : [`item=${item}`]),
  ].join('&')
  const link = `${origin}/s/${code}${extra && `?${extra}`}`
  return (
    <FormSection title="Đường dẫn">
      <ChoiceGrid legend="Đăng ở đâu" options={[...PLACES]} value={place} onChange={setPlace} />
      <LabeledField label="Mở sẵn">
        {(c) => (
          <PickOne
            {...c}
            value={item}
            options={[{ value: ALL, label: 'Cả hàng hóa' }, ...items]}
            onChange={setPicked}
          />
        )}
      </LabeledField>
      <span className="mx-auto block w-40">
        <QrCode
          text={`${origin}/#shop=${code}${extra && `&${extra}`}`}
          label="Mã QR trang đặt hàng"
        />
      </span>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link)
              toast.add({ type: 'success', title: 'Đã chép đường dẫn' })
            } catch {
              toast.add({ type: 'error', title: 'Chưa chép được', description: link })
            }
          }}
        >
          <Copy aria-hidden />
          Chép
        </Button>
        <Button type="button" variant="ghost" onClick={onReplace}>
          Đổi đường dẫn
        </Button>
      </div>
    </FormSection>
  )
}
