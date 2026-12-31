// Phần 22: neo nhật ký (RSK-1). Phá trên một bản sao của database máy dev, không đụng bản thật.
// Cần API chạy với OMNISTOCK_AUDIT_ANCHOR_CRON='*/5 * * * * *' để khỏi chờ tới đầu giờ.
// Chạy một mình: có ai ghi nhật ký sau lúc sao thì bản sao thiếu dòng so với kho, bước 2 báo lệch.
import { execFileSync, spawnSync } from 'node:child_process'
import { check, finish, openShop, sql } from './lib.ts'

const VAULT = 'http://localhost:7171/omnistock-audit'
const COPY = 'audit_trial'
const vault = (method: string, path = '', headers: string[] = []) => {
  const out = execFileSync(
    'curl',
    [
      ...[
        '-s',
        '-w',
        '\n%{http_code}',
        '-X',
        method,
        '--user',
        'vault-local-only:vault-local-only',
      ],
      ...['--aws-sigv4', 'aws:amz:us-east-1:s3', '-H', 'x-amz-content-sha256: UNSIGNED-PAYLOAD'],
      ...headers.flatMap((h) => ['-H', h]),
      VAULT + path,
    ],
    { encoding: 'utf8' },
  )
  const end = out.lastIndexOf('\n')
  return { body: out.slice(0, end), status: Number(out.slice(end + 1)) }
}
const inDatabase = (script: string) =>
  execFileSync('docker', ['exec', '-i', 'omnistock-postgres-1', 'sh', '-eu'], {
    input: script,
    encoding: 'utf8',
  }).trim()
const onCopy = (query: string) =>
  inDatabase(`psql -U postgres -v ON_ERROR_STOP=1 -Atq -d ${COPY} <<'SQL'\n${query}\nSQL`)
const compare = (...args: string[]) => {
  const run = spawnSync('infra/local/audit-check.sh', args, {
    env: { ...process.env, DB_URL: `jdbc:postgresql://localhost:5443/${COPY}` },
    encoding: 'utf8',
  })
  return { code: run.status, text: run.stdout + run.stderr }
}

const broken = 'select count(*) from audit_verify()'
const before = sql(broken)
const [cut, forged, edited] = await Promise.all(
  ['Cửa hàng Mất Dòng Cuối', 'Cửa hàng Tính Lại Chuỗi', 'Cửa hàng Sửa Lén'].map((n) => openShop(n)),
)
if (!cut || !forged || !edited) throw new Error('Thiếu cửa hàng thử')
const shops = [cut.tenant, forged.tenant, edited.tenant]

// Chờ tới khi cả ba cửa hàng đã nằm trong kho.
// Mỗi lần kho chỉ trả 1.000 tên, nên đi tiếp từ tên cuối đã thấy.
const seen: string[] = []
const names = () => {
  for (;;) {
    const after = seen.length > 0 ? `&start-after=${encodeURIComponent(seen.at(-1) ?? '')}` : ''
    const page = vault('GET', `?list-type=2&prefix=anchors%2F${after}`).body
    const found = [...page.matchAll(/<Key>([^<]+)</g)].flatMap((m) => m[1] ?? [])
    seen.push(...found)
    if (found.length === 0) return seen
  }
}
let mine: string | undefined
for (let i = 0; i < 30 && !mine; i++) {
  await new Promise((r) => setTimeout(r, 1000))
  const recent = names().slice(-5)
  const bodies = recent.map((n) => vault('GET', `/${n}`).body)
  if (shops.every((s) => bodies.some((b) => b.includes(s)))) {
    mine = recent.find((_, i) => bodies[i]?.includes(shops[0] as string))
  }
}
if (!mine) throw new Error('Không thấy tệp neo: API có chạy với cron 5 giây không?')
const content = vault('GET', `/${mine}`).body
check(
  'Tệp neo có mã cửa hàng, không có tên cửa hàng',
  [true, false],
  [content.includes(cut.tenant), content.includes('Cửa hàng')],
)

try {
  inDatabase(`dropdb -U postgres --if-exists --force ${COPY}
createdb -U postgres ${COPY}
pg_dump -U postgres omnistock | psql -U postgres -v ON_ERROR_STOP=1 -q -d ${COPY} >/dev/null`)
  const clean = compare()
  check('Chưa ai phá: đối chiếu đạt', 0, clean.code)
  console.error(clean.text.trim())

  onCopy(`delete from audit_log a where tenant_id = '${cut.tenant}'
    and seq = (select max(seq) from audit_log where tenant_id = a.tenant_id)`)
  onCopy(`do $$ declare r audit_log; prev bytea; begin
    for r in select * from audit_log where tenant_id = '${forged.tenant}' order by seq loop
      r.payload := '{"sửa": true}'; r.prev_hash := coalesce(prev, '\\x00'::bytea);
      r.hash := audit_hash(r); prev := r.hash;
      update audit_log set payload = r.payload, prev_hash = r.prev_hash, hash = r.hash
        where tenant_id = r.tenant_id and seq = r.seq;
    end loop; end $$`)
  check('Xóa dòng cuối, tính lại cả chuỗi: kiểm trong database vẫn báo tốt', '0', onCopy(broken))
  onCopy(
    `update audit_log set payload = '{"sửa": true}' where tenant_id = '${edited.tenant}' and seq = 1`,
  )
  const found = compare()
  const about = (tenant: string) =>
    found.text
      .split('\n')
      .filter((l) => l.includes(tenant))
      .map((l) => l.split(' ')[0])
  check('Đối chiếu với kho neo: không đạt', 1, found.code)
  check('Cửa hàng mất dòng cuối', ['ROWS_MISSING'], about(cut.tenant))
  check('Cửa hàng bị tính lại cả chuỗi', ['ANCHOR_MISMATCH'], about(forged.tenant))
  check('Cửa hàng bị sửa một dòng', ['CHAIN_BROKEN'], about(edited.tenant))
} finally {
  inDatabase(`dropdb -U postgres --if-exists --force ${COPY}`)
}

check('Không vào được database: báo chưa kiểm được, không báo bị sửa', 2, compare().code)
const version = vault('GET', `?versions&prefix=${mine}`).body.match(/<VersionId>([^<]+)</)?.[1]
check(
  'Xóa tệp neo bằng tài khoản gốc của kho',
  403,
  vault('DELETE', `/${mine}?versionId=${version}`, ['x-amz-bypass-governance-retention: true'])
    .status,
)
check('Tệp vẫn còn nguyên', true, vault('GET', `/${mine}`).body === content)
check('Nhật ký máy dev không bị đụng tới', before, sql(broken))
finish()
