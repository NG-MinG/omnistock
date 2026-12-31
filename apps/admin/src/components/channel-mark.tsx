import type { LucideIcon } from 'lucide-react'

type Props = {
  icon: LucideIcon
  /** Lớp nền của kênh, lấy từ `channelOf(…).mark`. */
  mark: string
  /** Logo thật của hãng; có thì thay cho biểu tượng. */
  logo?: string | undefined
  /** `small`: đứng cạnh chữ. Mặc định: đầu hàng danh sách. */
  small?: boolean
  /** Đơn đã đóng, đối soát đã hủy. */
  quiet?: boolean
}

/** Dấu nhận ra kênh bán, giống nhau ở mọi màn: logo của hãng, hoặc biểu tượng trên màu của kênh. */
export function ChannelMark({ icon: Icon, mark, logo, small, quiet }: Props) {
  const size = small ? 'size-6 rounded-md' : 'size-9 rounded-lg'
  if (logo) {
    return (
      <span
        aria-hidden
        className={`block shrink-0 overflow-hidden outline outline-border -outline-offset-1 ${size} ${quiet ? 'opacity-50' : ''}`}
      >
        <img src={logo} alt="" width={36} height={36} className="size-full" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center ${size} ${quiet ? 'bg-secondary text-muted-foreground' : mark}`}
    >
      {/* `!`: mục đang trỏ tới trong menu tô lại màu mọi thứ bên trong nó, tới từng nét của biểu tượng. */}
      <Icon
        className={`${small ? 'size-3.5' : 'size-4.5'} ${quiet ? '' : 'text-white! **:text-white!'}`}
      />
    </span>
  )
}
