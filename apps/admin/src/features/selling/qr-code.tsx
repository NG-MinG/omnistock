import { encode } from 'uqr'

const QUIET_ZONE = 4 // số ô trắng quanh mã theo chuẩn QR; thiếu thì nhiều máy không đọc được

/** Vẽ bằng một đường SVG: in ở cỡ nào cũng sắc, không chèn HTML từ thư viện. */
export function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { ecc: 'M', border: QUIET_ZONE })
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')))
    .join('')
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} className="w-full">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" shapeRendering="crispEdges" />
    </svg>
  )
}
