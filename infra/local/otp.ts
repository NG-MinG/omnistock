// Mã hai lớp của tài khoản thử ở local. Khóa nằm trong keycloak/omnistock-realm.json, không dùng ở đâu khác.
// Ví dụ: node infra/local/otp.ts chu.quan
import { createHmac } from 'node:crypto'

const LOCAL_SECRETS: Record<string, string> = {
  'van.hanh': 'omnistock-local-vanhanh',
  'chu.quan': 'omnistock-local-chuquan',
}

/** RFC 6238: SHA-1, 30 giây, 6 số. */
export function totp(secret: string, now = Date.now()): string {
  const step = Buffer.alloc(8)
  step.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)))
  const mac = createHmac('sha1', secret).update(step).digest()
  const at = mac.readUInt8(mac.length - 1) & 0xf
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}

/** null: tài khoản không cài mã, như nhân viên thường. */
export const localOtp = (user: string) => {
  const secret = LOCAL_SECRETS[user]
  return secret ? totp(secret) : null
}

if (import.meta.main) console.log(localOtp(process.argv[2] ?? 'chu.quan') ?? '')
