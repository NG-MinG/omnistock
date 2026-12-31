import { Phone } from 'lucide-react'

type Props = { address?: string | null | undefined; phone?: string | null | undefined }

export function Contact({ address, phone }: Props) {
  if (!address && !phone) return null
  return (
    <footer className="mt-8 grid justify-items-center gap-1 border-t pt-4 text-center text-muted-foreground text-sm">
      {address && <p>{address}</p>}
      {phone && (
        <a
          href={`tel:${phone.replace(/[^\d+]/g, '')}`}
          className="flex min-h-11 items-center gap-1.5 px-3 font-medium text-primary"
        >
          <Phone aria-hidden className="size-4" />
          Gọi {phone}
        </a>
      )}
    </footer>
  )
}
