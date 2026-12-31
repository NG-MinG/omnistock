import { formatDigits } from './format'

export const pointsText = (points: number) =>
  `${points < 0 ? '−' : ''}${formatDigits(Math.abs(points))} điểm`

/** Mã chỉ có chữ in hoa không dấu và số; gõ thường, gõ cách đều nhận. */
export const cleanCode = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/gi, 'D')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 20)
