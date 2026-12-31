/** Tên ngắn hơn mức này thì vừa hai dòng, không phải tách. */
const FITS = 24

/**
 * Tên mặt hàng tối đa hai dòng. Biến thể chỉ khác nhau ở phần trong ngoặc cuối tên, nên phần đó có dòng
 * riêng và không bao giờ bị cắt.
 */
export function ItemName({ name, className = '' }: { name: string; className?: string }) {
  const [, base, kind] = /^(.+) (\([^()]+\))$/.exec(name) ?? []
  if (!base || name.length <= FITS) {
    return (
      <span title={name} className={`line-clamp-2 min-w-0 break-words ${className}`}>
        {name}
      </span>
    )
  }
  return (
    <span title={name} className={`block min-w-0 break-words ${className}`}>
      <span className="line-clamp-1">{base}</span> <span className="block">{kind}</span>
    </span>
  )
}
