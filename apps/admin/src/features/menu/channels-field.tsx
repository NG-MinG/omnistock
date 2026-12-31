import { useState } from 'react'
import { putChannelListings, useListChannelListings } from '@/api/generated/api'
import { CheckGrid } from '@/components/check-grid'
import { FormSection } from '@/components/form-section'
import { Button } from '@/components/ui/button'
import { channelsFor, type SalesChannel } from '@/lib/channels'
import { servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'

/**
 * Các kênh không bán món này, chung mọi cửa hàng. `itemIds` là món đang sửa, hoặc mọi loại của một
 * sản phẩm: chỉ khi không loại nào bán thì kênh mới coi là tắt.
 */
export function useItemChannels(itemIds: string[]) {
  const listings = useListChannelListings()
  const [edited, setEdited] = useState<SalesChannel[]>()
  const off = (listings.data ?? []).filter((l) => !l.listed && itemIds.includes(l.itemId))
  const saved = [...new Set(off.map((l) => l.channel))].filter(
    (c) => off.filter((l) => l.channel === c).length === itemIds.length,
  )
  const hidden = edited ?? saved
  const added = hidden.filter((c) => !saved.includes(c))
  const removed = saved.filter((c) => !hidden.includes(c))
  return {
    ready: listings.isSuccess,
    hidden,
    setHidden: setEdited,
    dirty: added.length + removed.length > 0,
    /** Gọi sau khi món đã lưu: món mới phải có thật thì mới đặt kênh được. */
    save: async (ids: string[]) => {
      if (added.length > 0) {
        await putChannelListings({ itemIds: ids, channels: added, listed: false })
      }
      if (removed.length > 0) {
        await putChannelListings({ itemIds: ids, channels: removed, listed: true })
      }
    },
  }
}

export function ChannelsField({ channels }: { channels: ReturnType<typeof useItemChannels> }) {
  const all = channelsFor(servesFood(useTenant().trade))
  const [open, setOpen] = useState(false)
  if (!channels.ready) return null
  const on = all.filter((c) => !channels.hidden.includes(c.value))
  return (
    <FormSection
      title="Kênh bán"
      action={
        !open && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-mr-2.5 text-primary"
            onClick={() => setOpen(true)}
          >
            Chọn kênh
          </Button>
        )
      }
    >
      {open ? (
        <CheckGrid
          legend="Bán ở các kênh"
          legendHidden
          narrow
          options={all.map((c) => ({ value: c.value, label: c.label }))}
          values={on.map((c) => c.value)}
          onChange={(values) =>
            channels.setHidden(all.map((c) => c.value).filter((c) => !values.includes(c)))
          }
        />
      ) : (
        <p>
          {on.length === all.length
            ? 'Bán ở mọi kênh.'
            : on.length === 0
              ? 'Không bán ở kênh nào.'
              : on.map((c) => c.label).join(', ')}
        </p>
      )}
    </FormSection>
  )
}
