import { createContext, type ReactNode, useContext, useState } from 'react'
import type { StoreView } from '@/api/generated/api'
import { photoUrl } from '@/components/food-tile'
import { formatDateTime } from '@/lib/format'
import { useTenant } from '@/session/tenant'
import type { Paper, Part } from './labels'
import { type BlockType, fill, type LayoutBlock, type Values } from './layout'

export type Look = {
  paper: Paper
  parts: readonly Part[]
  hidden: readonly Part[]
  /** Trống: phiếu nội bộ, bố cục cố định. */
  layout: readonly LayoutBlock[]
}
/** Lần in do máy chủ ghi; xem trước và in thử thì là số mẫu. */
export type Printed = { number: number; printedBy: string; printedAt: string }

type Sheet = {
  store: StoreView
  look: Look
  printed: Printed
  /** In thử: ra giấy nhưng không có trong sổ. */
  trial?: boolean | undefined
  /** Khối đang sửa, chỉ có ở bản xem trước. */
  picked?: number | undefined
}
type Props = Sheet & { children: ReactNode }
const SheetContext = createContext<Sheet | null>(null)

/** Tờ giấy: đầu phiếu, dấu tập huấn, dấu in lại, nội dung, người in. Khổ giấy ở `app.css`. */
export function SlipPaper({ children, ...sheet }: Props) {
  const { store, look, printed } = sheet
  const tenant = useTenant()
  const shows = (part: Part) => look.parts.includes(part) && !look.hidden.includes(part)
  if (look.layout.length > 0) {
    return (
      <SheetContext value={sheet}>
        <article className={`slip slip-${look.paper}`}>{children}</article>
      </SheetContext>
    )
  }
  return (
    <article className={`slip slip-${look.paper}`}>
      <header>
        {shows('LOGO') && <Logo />}
        <p className="slip-shop">{tenant.name}</p>
        {store.name !== tenant.name && <p>{store.name}</p>}
        {shows('ADDRESS') && store.address && <p>{store.address}</p>}
        {shows('PHONE') && store.phone && <p>ĐT: {store.phone}</p>}
      </header>
      <Marks {...sheet} />
      {children}
      <p className="slip-small">
        In lúc {formatDateTime(printed.printedAt)}
        {shows('CASHIER') && `, ${printed.printedBy}`}
      </p>
      {shows('FOOTER') && store.receiptNote && <p className="slip-foot">{store.receiptNote}</p>}
    </article>
  )
}

/** Dấu không tắt, không dời được: luôn ngay trên tên phiếu. */
function Marks({ printed, trial }: Sheet) {
  const tenant = useTenant()
  return (
    <>
      {tenant.trainingEndsAt && <p className="slip-mark">TẬP HUẤN, KHÔNG PHẢI HÓA ĐƠN</p>}
      {trial && <p className="slip-mark">IN THỬ</p>}
      {printed.number > 1 && <p className="slip-mark">BẢN IN LẠI, LẦN {printed.number}</p>}
    </>
  )
}

type LayoutProps = {
  /** Nội dung của các khối riêng từng loại phiếu. */
  blocks: Partial<Record<BlockType, ReactNode>>
  /**
   * Khách đứng ngay sau phần tiền thì nằm chung khung với phần đó. `named`: mẫu này có in tên khách.
   */
  paid?: (customer: ReactNode, named: boolean) => ReactNode
  values: Values
}

/** Xếp các khối theo bố cục của cửa hàng (docs/specs/PRN-3). Khối lạ thì bỏ qua. */
export function SlipLayout({ blocks, paid, values }: LayoutProps) {
  const tenant = useTenant()
  const sheet = useContext(SheetContext)
  if (!sheet) return null
  const { store, look, printed, picked } = sheet
  const at = (i: number) => look.layout[i]?.type
  const all: Values = {
    ...values,
    'shop.name': tenant.name,
    'store.name': store.name,
    'store.address': store.address,
    'store.phone': store.phone,
    'print.by': printed.printedBy,
    'print.at': formatDateTime(printed.printedAt),
  }
  // Thứ tự là danh tính của khối ở đây: tờ phiếu không giữ trạng thái nào.
  const framed = (i: number, inside: ReactNode) => (
    <div key={i} data-block={i} className={picked === i ? 'slip-picked' : undefined}>
      {inside}
    </div>
  )
  function content(block: LayoutBlock, i: number): ReactNode {
    switch (block.type) {
      case 'LOGO':
        return <Logo />
      case 'SHOP':
        return (
          <>
            <p className="slip-shop">{tenant.name}</p>
            {store.name !== tenant.name && <p>{store.name}</p>}
          </>
        )
      case 'ADDRESS':
        return store.address && <p>{store.address}</p>
      case 'PHONE':
        return store.phone && <p>ĐT: {store.phone}</p>
      case 'TITLE':
        return (
          <>
            <Marks {...(sheet as Sheet)} />
            {blocks.TITLE}
          </>
        )
      case 'PAID':
        return paid?.(
          at(i + 1) === 'CUSTOMER' ? framed(i + 1, blocks.CUSTOMER) : null,
          look.layout.some((b) => b.type === 'CUSTOMER'),
        )
      case 'CUSTOMER':
        return blocks.CUSTOMER
      case 'PRINTED_AT':
        return (
          <p className="slip-small slip-printed">
            In lúc {formatDateTime(printed.printedAt)}
            {at(i + 1) === 'CASHIER' && `, ${printed.printedBy}`}
          </p>
        )
      case 'CASHIER':
        return at(i - 1) !== 'PRINTED_AT' && <p className="slip-small">In: {printed.printedBy}</p>
      case 'FOOTER':
        return store.receiptNote && <p className="slip-foot">{store.receiptNote}</p>
      case 'TEXT': {
        const text = fill(block.text ?? '', all)
        return (
          text && (
            <p
              className={`slip-text slip-${block.align ?? 'LEFT'} slip-${block.size ?? 'NORMAL'} ${block.bold ? 'slip-bold' : ''}`}
            >
              {text}
            </p>
          )
        )
      }
      case 'LINE':
        return <div className="slip-rule" />
      case 'SPACE':
        return <div className="slip-space" />
      default:
        return blocks[block.type]
    }
  }
  return look.layout.map((block, i) =>
    paid && block.type === 'CUSTOMER' && at(i - 1) === 'PAID' ? null : framed(i, content(block, i)),
  )
}

function Logo() {
  const tenant = useTenant()
  const [broken, setBroken] = useState(false)
  if (!tenant.logoId || broken) return null
  return (
    <img
      src={photoUrl(tenant.id, tenant.logoId)}
      alt=""
      width={160}
      height={64}
      onError={() => setBroken(true)}
    />
  )
}

export function SlipTitle({ children, detail }: { children: ReactNode; detail?: ReactNode }) {
  return (
    <div className="slip-title">
      <h2>{children}</h2>
      {detail}
    </div>
  )
}

/** Chữ bên trái xuống dòng, số bên phải không bao giờ mất. */
export function SlipRow(props: { label: ReactNode; strong?: boolean; children?: ReactNode }) {
  return (
    <p className={`slip-row ${props.strong ? 'slip-strong' : ''}`}>
      <span>{props.label}</span>
      {props.children !== undefined && <span>{props.children}</span>}
    </p>
  )
}

export const SlipBlock = ({ children }: { children: ReactNode }) => (
  <div className="slip-block">{children}</div>
)

/** Chỗ ký tay. */
export function SlipSigns({ names }: { names: string[] }) {
  return (
    <div className="slip-signs">
      {names.map((name) => (
        <span key={name}>{name}</span>
      ))}
    </div>
  )
}
