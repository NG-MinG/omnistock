import { createPortal } from 'react-dom'
import { ItemName } from '@/components/item-name'
import { code128Bits, ean13Bits, isEan13 } from '@/lib/barcode'
import { formatVnd } from '@/lib/format'

export type Paper = 'tem' | 'a4'
export type Tag = { code: string; name: string; price: number }

/**
 * Bản giấy của tem, chỉ hiện khi in. Nằm ngoài khung trang vì khung và phiếu đang mở đều ẩn khi in.
 * Khổ giấy ở `app.css`, vì trang không cho phép kiểu viết trong thẻ.
 */
export function LabelPaper({ paper, tags }: { paper: Paper; tags: Tag[] }) {
  return createPortal(
    <ul className={`labels labels-${paper}`} aria-hidden>
      {tags.map((tag, i) => (
        // Các tem giống hệt nhau và không đổi chỗ.
        <li key={`${tag.code}-${i}`}>
          <ItemName className="label-name" name={tag.name} />
          <Bars code={tag.code} />
          <span className="label-code">{tag.code}</span>
          <strong className="label-price">{formatVnd(tag.price)}</strong>
        </li>
      ))}
    </ul>,
    document.body,
  )
}

/** Mã 13 số vẽ theo EAN-13, mã khác theo Code 128. */
function Bars({ code }: { code: string }) {
  const bits = isEan13(code) ? ean13Bits(code) : code128Bits(code)
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${bits.length} 40`}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
    >
      {[...bits.matchAll(/1+/g)].map((run) => (
        <rect key={run.index} x={run.index} y="0" width={run[0].length} height="40" />
      ))}
    </svg>
  )
}
