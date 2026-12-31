import { type ReactNode, useLayoutEffect, useRef } from 'react'

type Props<K extends string> = {
  label: string
  /** `count`: số việc đang chờ ở phần đó; 0 thì không hiện. */
  tabs: { key: K; label: string; count?: number }[]
  current: K
  onChange: (key: K) => void
  /** Nút dùng chung cho cả trang, ở cuối hàng. */
  action?: ReactNode
}

/** Các phần của một trang, luôn một hàng. Ô trắng trượt sang phần vừa chọn. */
export function TabsBar<K extends string>({ label, tabs, current, onChange, action }: Props<K>) {
  const row = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)
  // Đo theo phần đang chọn; `ResizeObserver` lo lúc font tới muộn hay đổi cỡ cửa sổ.
  useLayoutEffect(() => {
    const place = () => {
      const on = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
      if (!on || !line.current) return
      line.current.style.width = `${on.offsetWidth}px`
      line.current.style.translate = `${on.offsetLeft}px 0`
    }
    place()
    const watch = new ResizeObserver(place)
    for (const tab of row.current?.querySelectorAll('button') ?? []) watch.observe(tab)
    return () => watch.disconnect()
  }, [current])
  // Một phần thì không có gì để chuyển.
  if (tabs.length < 2 && !action) return null
  return (
    <nav
      aria-label={label}
      className="bleed pad flex items-center justify-between gap-3 overflow-x-auto border-b py-2 [scrollbar-width:none] md:py-2.5"
    >
      <div
        ref={row}
        className="relative flex w-fit shrink-0 rounded-full bg-secondary p-1 max-sm:min-w-full"
      >
        {tabs.map(({ key, label: name, count }) => (
          <button
            key={key}
            type="button"
            aria-pressed={current === key}
            onClick={() => onChange(key)}
            className="relative z-1 inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-secondary-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset aria-pressed:font-medium aria-pressed:text-primary pointer-coarse:h-11 max-sm:flex-1 max-sm:px-2"
          >
            {name}
            {!!count && (
              <span className="min-w-5 rounded-full bg-tint px-1.5 text-center text-tint-ink text-xs tabular-nums leading-5">
                {count}
                <span className="sr-only"> việc chờ</span>
              </span>
            )}
          </button>
        ))}
        <span
          ref={line}
          aria-hidden
          className="absolute inset-y-1 left-0 rounded-full bg-card lift-1 transition-[translate,width] duration-300 ease-spring"
        />
      </div>
      {action}
    </nav>
  )
}
