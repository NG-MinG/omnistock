/**
 * Phần lẻ bớt cho khách khi trả hết bằng tiền mặt, cùng cách tính với máy chủ: luôn làm tròn xuống,
 * nợ nhỏ hơn mức thì thu đúng số. Máy chủ từ chối nếu hai bên ra khác nhau.
 */
export const roundOff = (due: number, unit: number) => (unit === 0 || due < unit ? 0 : due % unit)
