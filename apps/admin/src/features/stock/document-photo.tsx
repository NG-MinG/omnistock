import { useQuery } from '@tanstack/react-query'
import { CameraOff } from 'lucide-react'
import { useState } from 'react'
import type { StockDocumentView } from '@/api/generated/api'
import { httpFile } from '@/api/http'
import { StatusPill } from '@/components/status-pill'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { errorText } from '@/lib/form'
import { toDataUrl } from '@/lib/photo'
import { HAS_EVIDENCE } from './labels'

type Props = { storeId: string; document: StockDocumentView }

/** Ảnh kèm phiếu xuất. Phiếu đáng lẽ chụp được mà không có ảnh thì nói ra cho người duyệt. */
export function DocumentPhoto({ storeId, document: d }: Props) {
  const [open, setOpen] = useState(false)
  if (!d.photoId) {
    return d.reason && d.reason !== 'OTHER' && HAS_EVIDENCE.has(d.reason) ? (
      <p>
        <StatusPill tone="plain" icon={CameraOff}>
          Không có ảnh
        </StatusPill>
      </p>
    ) : null
  }
  return (
    <>
      <button
        type="button"
        aria-label="Xem ảnh hàng"
        onClick={() => setOpen(true)}
        className="mt-1 mb-1.5 block size-24 cursor-zoom-in overflow-hidden rounded-lg bg-secondary outline-none focus-visible:ring-3 focus-visible:ring-ring"
      >
        <Picture storeId={storeId} documentId={d.id} size="small" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Ảnh hàng</DialogTitle>
          </DialogHeader>
          <div className="grid h-[70dvh] place-items-center">
            <Picture storeId={storeId} documentId={d.id} size="large" />
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

function Picture(props: { storeId: string; documentId: string; size: 'small' | 'large' }) {
  const { storeId, documentId, size } = props
  const picture = useQuery({
    queryKey: ['stock-photo', storeId, documentId, size],
    queryFn: async ({ signal }) =>
      toDataUrl(
        await httpFile(
          `/api/v1/stores/${storeId}/stock-documents/${documentId}/photo/${size}`,
          signal,
        ),
      ),
    staleTime: Number.POSITIVE_INFINITY, // ảnh của một phiếu không bao giờ đổi
  })
  if (picture.isError) {
    return (
      <span className="block p-2 text-muted-foreground text-xs">{errorText(picture.error)}</span>
    )
  }
  if (!picture.data) return null
  return (
    <img
      src={picture.data}
      alt={size === 'large' ? 'Hàng xuất bỏ' : ''}
      className={
        size === 'large' ? 'max-h-[70dvh] max-w-full rounded-lg' : 'size-full object-cover'
      }
    />
  )
}
