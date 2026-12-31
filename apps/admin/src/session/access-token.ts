/** Chỉ để hiện hay ẩn lối vào và dẫn đường. API mới là nơi kiểm quyền. */
export function readAccessToken(token: string) {
  const claims = claimsOf(token)
  return {
    isOperator: strings(claims.roles).includes('PLATFORM_OPERATOR'),
    // Cùng luật với Identity.java: xin mức 2, hoặc Keycloak tự hỏi vì người này đã cài mã.
    secondFactor: claims.acr === '2' || strings(claims.amr).includes('otp'),
  }
}

function claimsOf(token: string): Record<string, unknown> {
  try {
    const payload = token.split('.')[1] ?? ''
    const claims: unknown = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return claims && typeof claims === 'object' ? { ...claims } : {}
  } catch {
    return {}
  }
}

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []
