import type { LucideIcon } from 'lucide-react'

export type Fact = {
  icon: LucideIcon
  label: string
  value: string | null | undefined
  /** Bấm để gọi, gửi thư. */
  href?: string
}

export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

/** Các mục của một hồ sơ. Mục trống thì không hiện. */
export function Facts({ facts }: { facts: Fact[] }) {
  return (
    <dl className="grid divide-y">
      {facts.map(
        ({ icon: Icon, label, value, href }) =>
          value && (
            <div key={label} className="relative py-2.5 pl-8">
              <Icon
                aria-hidden
                className="absolute top-3.5 left-0 size-4.5 text-muted-foreground"
              />
              <dt className="text-muted-foreground text-xs">{label}</dt>
              <dd className="whitespace-pre-line [overflow-wrap:anywhere]">
                {href ? (
                  <a className="text-primary underline-offset-4 hover:underline" href={href}>
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ),
      )}
    </dl>
  )
}
