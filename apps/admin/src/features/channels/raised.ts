/** Giá chung cộng thêm phần trăm, làm tròn lên hàng nghìn. Tính bằng số nguyên. */
export const raised = (price: number, percent: number) =>
  Math.ceil((price * (100 + percent)) / 100_000) * 1000
