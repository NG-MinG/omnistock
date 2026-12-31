type Config = {
  issuer: string
  /** Địa chỉ trang khách gọi mặt hàng, in vào mã QR ở bàn. */
  orderingUrl: string
  /** Trang hướng dẫn sử dụng. Bỏ trống thì không hiện mục này. */
  guideUrl?: string
}

let config: Promise<Config> | undefined

/** Đọc lúc chạy, để một bản build dùng được ở mọi môi trường. */
export function readConfig(): Promise<Config> {
  config ??= fetch('/config.json').then((res) => res.json() as Promise<Config>)
  return config
}
