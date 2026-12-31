// Luật đăng nhập ở local và staging phải giống nhau, nếu không thì test ở local không nói lên gì.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

type Realm = Record<string, unknown> & {
  authenticationFlows: { alias: string }[]
  authenticatorConfig: { alias: string }[]
  clients: { clientId: string }[]
}

const root = join(import.meta.dirname, '..')
const read = (path: string): Realm => JSON.parse(readFileSync(join(root, path), 'utf8'))
const local = read('local/keycloak/omnistock-realm.json')
const staging = read('staging/realm.json')

// Chỉ những khác biệt này là cố ý.
for (const realm of [local, staging]) {
  for (const key of ['displayName', 'smtpServer', 'sslRequired', 'users', 'directGrantFlow']) {
    delete realm[key]
  }
  delete realm.otpPolicyCodeReusable // local cho dùng lại mã trong 30 giây để test chạy song song
  const isLocalOnly = (name: string) => /local-(token|cli)/.test(name)
  realm.authenticationFlows = realm.authenticationFlows.filter((f) => !isLocalOnly(f.alias))
  realm.authenticatorConfig = realm.authenticatorConfig.filter((c) => !isLocalOnly(c.alias))
  realm.clients = realm.clients.filter((c) => !isLocalOnly(c.clientId))
}
const text = (realm: unknown) =>
  JSON.stringify(realm, null, 2)
    .replace(/\$\{WEB_URL\}/g, 'http://localhost:5173')
    .split('\n')

const [a, b] = [text(local), text(staging)]
const at = a.findIndex((line, i) => line !== b[i])
if (at >= 0 || a.length !== b.length) {
  console.error(`Realm local và staging lệch nhau:\n  local:   ${a[at]}\n  staging: ${b[at]}`)
  process.exit(1)
}
if (read('staging/realm.json').otpPolicyCodeReusable !== false) {
  console.error('Staging không được cho dùng lại mã hai lớp')
  process.exit(1)
}
console.log('Realm local và staging khớp nhau')
