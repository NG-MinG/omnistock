import { Link } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import {
  type ImportResult,
  type Preview,
  previewChannelImport,
  putChannelImportOrders,
  putChannelItems,
  type StoreView,
  useGetStoreMenu,
  useListChannelItems,
  useListStores,
} from '@/api/generated/api'
import { ApiError } from '@/api/http'
import { ChoiceGrid } from '@/components/choice-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { Paged } from '@/components/pager'
import { type Choice, PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { StatusPill } from '@/components/status-pill'
import { Stepper } from '@/components/stepper'
import { Figures, FileButton } from '@/components/table-import'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { channelOf } from '@/lib/channels'
import { formatDate, formatDigits, formatVnd } from '@/lib/format'
import { decode, short } from '@/lib/table'
import { useSaving } from '@/lib/use-saving'
import { useStored } from '@/lib/use-stored'
import { say } from '@/lib/wording'
import { readXlsx, UnreadableFile } from '@/lib/xlsx'
import { can } from '@/session/rights'
import { useTenant } from '@/session/tenant'
import { listingsOf, type Planned, placedOf, planOf, requestOf, type Shelf } from './import-plan'
import {
  type Asked,
  askedOf,
  type Listing,
  MARKETS,
  type Market,
  type MarketFile,
  ordersOf,
  PICKABLE,
  type Pickable,
  type Picks,
  rowsOfText,
  type Table,
  tableOf,
} from './market-file'

const MOST_BYTES = 5_000_000
const BATCH = 50

type Read = { file: MarketFile; listings: Listing[]; preview: Preview }
type Phase =
  | { at: 'source' }
  | { at: 'columns'; table: Table; asked: Asked }
  | ({ at: 'preview' } & Read)
  | ({ at: 'done' } & Read)
/** Hàng và số lượng đang chọn cho một mã trên sàn, chưa lưu. */
type Draft = { itemId: string; pieces: number }
/** Một lần nhập: mã và danh sách đơn giữ nguyên khi bấm lại sau lỗi mạng. */
type Run = { id: string; orders: Planned[]; skipped: number }

/** Nhập đơn từ file sàn. File chỉ đọc ở đây; máy chủ chỉ nhận mã đơn, mã hàng và tiền. */
export function ImportSheet({ store, onClose }: { store: StoreView; onClose: () => void }) {
  const tenant = useTenant()
  const stores = useListStores()
  const [market, setMarket] = useState<Market>('SHOPEE')
  const [phase, setPhase] = useState<Phase>({ at: 'source' })
  const [text, setText] = useState('')
  const [picks, keepPicks] = usePicks(market)
  const [choosing, setChoosing] = useState<Picks>({})
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  /** Đơn người dùng tự đổi dấu chọn. */
  const [ticks, setTicks] = useState<Record<string, boolean>>({})
  const [results, setResults] = useState<ImportResult[]>([])
  const chosenFile = useRef<File>(undefined)
  /** Bấm "Xem lại" thay vì "Xong". */
  const again = useRef(false)
  const run = useRef<Run>(undefined)
  const ids = useRef(new Map<string, string>())
  const matching = useListChannelItems(market, { query: { enabled: can(tenant, 'MENU') } })
  const canMatch =
    can(tenant, 'MENU') && !(matching.error instanceof ApiError && matching.error.status === 403)

  const { label } = channelOf(market)
  const read = phase.at === 'preview' || phase.at === 'done' ? phase : null
  const plan = read && planOf(read.file, read.preview, read.listings)
  const of = (fate: Planned['fate']) => plan?.orders.filter((o) => o.fate === fate) ?? []
  const ready = of('READY')
  const isTicked = (o: Planned) => ticks[o.code] ?? !o.old
  const ticked = ready.filter(isTicked)
  const saved = Object.entries(drafts).filter(([, d]) => d.itemId)
  const started = results.length > 0

  async function load(table: Table, use: Picks): Promise<string | undefined> {
    const asked = askedOf(table, use)
    if (asked) {
      setChoosing({})
      setPhase({ at: 'columns', table, asked })
      return undefined
    }
    const file = ordersOf(table, use)
    if (typeof file === 'string') return file
    await look(file)
    setText('')
    return undefined
  }

  /** Hỏi máy chủ đơn nào đã có, hàng nào đã ghép. */
  async function look(file: MarketFile) {
    const listings = listingsOf(file.orders)
    const orders = placedOf(file.orders)
    const preview: Preview =
      orders.length === 0
        ? { orders: [], listings: [], lowPercent: 100 }
        : await previewChannelImport(store.id, { channel: market, orders, listings })
    run.current = undefined
    setResults([])
    setDrafts({})
    setPhase({
      at: 'preview',
      file,
      listings: orders.length === 0 ? [] : listings,
      preview,
    })
  }

  async function open(file: File | undefined): Promise<string | undefined> {
    let rows: string[][]
    if (!file) {
      if (!text.trim()) return 'Chọn tệp tải từ sàn, hoặc dán bảng.'
      rows = rowsOfText(text)
    } else {
      if (file.size > MOST_BYTES) return 'Tệp quá 5 MB. Chọn khoảng ngày ngắn hơn rồi xuất lại.'
      const bytes = new Uint8Array(await file.arrayBuffer())
      const starts = (...head: number[]) => head.every((b, i) => bytes[i] === b)
      if (starts(0xd0, 0xcf)) {
        return 'Tệp Excel đời cũ hoặc có mật khẩu. Mở bằng Excel rồi lưu lại dạng .xlsx.'
      }
      if (starts(0x50, 0x4b)) {
        try {
          rows = await readXlsx(bytes)
        } catch (error) {
          if (error instanceof UnreadableFile) return error.message
          throw error
        }
      } else {
        const result = decode(bytes)
        if ('problem' in result) return result.problem
        rows = rowsOfText(result.text)
      }
    }
    const table = tableOf(rows, market, !file)
    return typeof table === 'string' ? table : load(table, picks)
  }

  async function pick({ table, asked }: { table: Table; asked: Asked }) {
    const goods = asked.missing.includes('sku')
    const lacking = asked.missing.filter(
      (f) => !choosing[f] && !(goods && ['sku', 'name', 'variant'].includes(f)),
    )
    const first = lacking[0]
    if (first) return `Chọn cột ${PICKABLE[first].label}`
    if (goods && !choosing.sku && !choosing.name) return 'Chọn cột mã hàng hoặc tên hàng'
    const next = { ...picks, ...choosing }
    keepPicks(next)
    return load(table, next)
  }

  async function match(file: MarketFile, shelves: Shelf[]) {
    try {
      await putChannelItems(market, {
        items: saved.map(([code, draft]) => {
          const shelf = shelves.find((s) => s.code === code)
          return {
            code,
            label: shelf?.label ?? code,
            itemId: draft.itemId,
            quantity: draft.pieces,
            version: shelf?.version ?? null,
          }
        }),
      })
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'EDIT_CONFLICT')) throw error
      await look(file)
      return error.message
    }
    await look(file)
    toast.add({ type: 'success', title: `Đã ghép ${saved.length} hàng` })
    return undefined
  }

  async function record({ file, listings, preview }: Read) {
    const now = run.current ?? {
      id: crypto.randomUUID(),
      orders: ticked,
      skipped: file.orders.length - ticked.length,
    }
    run.current = now
    const idOf = (code: string) => {
      const id = ids.current.get(code) ?? crypto.randomUUID()
      ids.current.set(code, id)
      return id
    }
    let done = results
    try {
      while (done.length < now.orders.length) {
        const batch = now.orders.slice(done.length, done.length + BATCH)
        const written = await putChannelImportOrders(store.id, now.id, {
          channel: market,
          skipped: now.skipped,
          orders: batch.map((o) => requestOf(o, idOf(o.code), preview, listings)),
        })
        done = [...done, ...written]
        setResults(done)
      }
    } catch (error) {
      // Chưa lô nào xong thì còn đổi dấu chọn được, nên lần bấm sau là lần nhập mới. Mã từng đơn vẫn
      // giữ nguyên, nên đơn nào lỡ ghi rồi cũng không ghi hai lần.
      if (done.length === 0) run.current = undefined
      throw error
    }
    setPhase({ at: 'done', file, listings, preview })
    const count = done.filter((r) => r.state === 'RECORDED').length
    if (count > 0) toast.add({ type: 'success', title: `Đã ghi ${count} đơn ${label}` })
  }

  const { saving, problem, submit } = useSaving(async () => {
    const file = chosenFile.current
    chosenFile.current = undefined
    if (phase.at === 'source') return open(file)
    if (phase.at === 'columns') return pick(phase)
    if (phase.at === 'done') {
      if (again.current) await look(phase.file)
      else onClose()
      again.current = false
      return undefined
    }
    if (saved.length > 0) return match(phase.file, plan?.shelves ?? [])
    if (ready.length === 0) {
      onClose()
      return undefined
    }
    if (ticked.length === 0) return 'Chọn ít nhất một đơn'
    await record(phase)
    return undefined
  })

  const many = (stores.data?.length ?? 0) > 1
  const submitLabel =
    phase.at === 'source'
      ? 'Xem trước'
      : phase.at === 'columns'
        ? 'Đọc tiếp'
        : phase.at === 'done'
          ? 'Xong'
          : saved.length > 0
            ? `Lưu ghép ${saved.length} hàng`
            : ready.length === 0
              ? 'Đóng'
              : started
                ? `Đã ghi ${results.length}/${run.current?.orders.length ?? ticked.length}`
                : `Ghi ${ticked.length} đơn${many ? ` vào ${short(store.name)}` : ''}`

  return (
    <EditorSheet
      title="Nhập đơn từ file"
      submitLabel={submitLabel}
      dirty={
        phase.at === 'columns' ||
        (phase.at === 'source' && !!text) ||
        (phase.at === 'preview' && ready.length + saved.length > 0)
      }
      saving={saving}
      notice={
        problem && (
          <Problem>
            {problem}
            {started && phase.at === 'preview' && ' Bấm lại để ghi tiếp, không bị trùng.'}
          </Problem>
        )
      }
      onSubmit={submit}
      onClose={onClose}
    >
      {phase.at === 'source' && (
        <Source
          market={market}
          onMarket={setMarket}
          store={store}
          text={text}
          onText={setText}
          onChoose={(file) => {
            chosenFile.current = file
            void submit({ preventDefault: () => undefined })
          }}
          {...(Object.keys(picks).length > 0 && { onForget: () => keepPicks({}) })}
        />
      )}
      {phase.at === 'columns' && (
        <Columns asked={phase.asked} picks={choosing} onPick={setChoosing} label={label} />
      )}
      {plan && phase.at === 'preview' && (
        <>
          <Figures
            of={[
              ['Sẽ ghi', ticked.length],
              ['Cần ghép', of('MATCH').length],
              ['Cần xem', of('REVIEW').length + of('RETURN').length + phase.file.stray.length],
              ['Bỏ qua', of('SKIP').length + ready.length - ticked.length],
            ]}
          />
          {phase.file.picked.length > 0 && (
            <Problem tone="attention">
              Đang đọc theo cột bạn đã chỉ: {phase.file.picked.map((c) => `“${c}”`).join(', ')}. Sai
              thì đóng lại, bấm “Quên các cột đã chỉ”.
            </Problem>
          )}
          {phase.file.absent.length > 0 && (
            <Problem tone="attention">
              File không có cột {phase.file.absent.map((c) => `“${c}”`).join(', ')}. Kiểm đơn có
              voucher, đơn trả hàng trước khi ghi.
            </Problem>
          )}
          {!started && (
            <Matching
              shelves={plan.shelves}
              {...{ store, market, canMatch, drafts }}
              onDraft={(code, draft) => setDrafts((now) => ({ ...now, [code]: draft }))}
            />
          )}
          <Reasons title="Cần trả hàng" rows={of('RETURN')} store={store} />
          <Reasons title="Cần xem" rows={of('REVIEW')} store={store}>
            {phase.file.stray.length > 0 && (
              <p>Dòng không có mã đơn: {phase.file.stray.slice(0, 10).join(', ')}</p>
            )}
          </Reasons>
          {[false, true].map((old) => (
            <Ready
              key={String(old)}
              title={old ? 'Đặt quá 7 ngày. Có thể kho đã trừ' : 'Đơn sẽ ghi'}
              rows={ready.filter((o) => o.old === old)}
              isTicked={isTicked}
              locked={started || saving}
              onTick={(rows, on) =>
                setTicks((now) => ({
                  ...now,
                  ...Object.fromEntries(rows.map((o) => [o.code, on])),
                }))
              }
            />
          ))}
          <Reasons title="Bỏ qua, không đổi gì" rows={of('SKIP')} store={store} />
        </>
      )}
      {phase.at === 'done' && (
        <Done
          results={results}
          skipped={run.current?.skipped ?? 0}
          onAgain={() => {
            again.current = true
            void submit({ preventDefault: () => undefined })
          }}
        />
      )}
    </EditorSheet>
  )
}

/** Cột người dùng đã chỉ, nhớ trên máy này riêng từng sàn. Chỉ là tên cột, không có dữ liệu. */
function usePicks(market: Market): [Picks, (picks: Picks) => void] {
  const [kept, keep] = useStored('import-columns', '{}', (v): v is string => v.startsWith('{'))
  let all: Partial<Record<Market, Picks>> = {}
  try {
    all = JSON.parse(kept)
  } catch {
    // Bản ghi hỏng thì coi như chưa chỉ cột nào.
  }
  return [all[market] ?? {}, (picks) => keep(JSON.stringify({ ...all, [market]: picks }))]
}

function Source(props: {
  market: Market
  onMarket: (market: Market) => void
  store: StoreView
  text: string
  onText: (text: string) => void
  onChoose: (file: File) => void
  onForget?: () => void
}) {
  return (
    <>
      <FormSection>
        <ChoiceGrid
          legend="Sàn"
          options={MARKETS.map((value) => ({ value, label: channelOf(value).label }))}
          value={props.market}
          onChange={props.onMarket}
        />
        <p>
          Trừ kho ở <span className="font-medium">{props.store.name}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <FileButton accept=".xlsx,.csv" onChoose={props.onChoose}>
            Chọn tệp
          </FileButton>
          {props.onForget && (
            <Button type="button" variant="ghost" onClick={props.onForget}>
              Quên các cột đã chỉ
            </Button>
          )}
        </div>
        <p className="text-muted-foreground text-xs">
          Tệp chỉ đọc trên máy này. Tên, số điện thoại, địa chỉ người mua không được gửi đi.
        </p>
      </FormSection>
      <FormSection>
        <LabeledField label="Hoặc dán bảng" hint="Chép cả hàng tiêu đề.">
          {(c) => (
            <Textarea
              {...c}
              className="field-sizing-fixed h-36 overflow-auto whitespace-pre"
              placeholder={'Mã đơn hàng\tTrạng Thái Đơn Hàng\n261201KTPQ8\tHoàn thành'}
              value={props.text}
              onChange={(e) => props.onText(e.target.value)}
            />
          )}
        </LabeledField>
      </FormSection>
    </>
  )
}

function Columns(props: {
  asked: Asked
  label: string
  picks: Picks
  onPick: (picks: Picks) => void
}) {
  const { asked, picks, onPick } = props
  const optional = asked.missing.includes('sku')
  return (
    <FormSection title={`Chưa nhận ra vài cột của ${props.label}`}>
      {asked.missing.map((field: Pickable) => (
        <LabeledField
          key={field}
          label={PICKABLE[field].label}
          hint={PICKABLE[field].hint}
          required={!(optional && ['sku', 'name', 'variant'].includes(field))}
        >
          {(c) => (
            <PickOne
              {...c}
              placeholder="Chọn cột trong file"
              options={asked.choices.map((h) => ({ value: h, label: h }))}
              value={picks[field] ?? ''}
              onChange={(header) => onPick({ ...picks, [field]: header })}
            />
          )}
        </LabeledField>
      ))}
    </FormSection>
  )
}

type MatchingProps = {
  shelves: Shelf[]
  store: StoreView
  market: Market
  canMatch: boolean
  drafts: Record<string, Draft>
  onDraft: (code: string, draft: Draft) => void
}

/** Hàng chưa ghép phải chọn; hàng đã ghép xem lại và sửa được. */
function Matching({ shelves, store, market, canMatch, drafts, onDraft }: MatchingProps) {
  const menu = useGetStoreMenu(store.id, { query: { enabled: canMatch } })
  const { label } = channelOf(market)
  const options: Choice<string>[] = (menu.data?.categories ?? []).flatMap((c) =>
    c.items
      .filter((i) => !i.measure)
      .map((i) => ({
        value: i.id,
        label: i.name,
        detail: i.notSoldOn.includes(market)
          ? `Đang tắt ở ${label}`
          : formatVnd(i.channelPrices.find((p) => p.channel === market)?.price ?? i.price),
        group: c.name,
      })),
  )
  const fresh = shelves.filter((s) => !s.itemId)
  const matched = shelves.filter((s) => s.itemId)
  const editor = (s: Shelf) => {
    const draft = drafts[s.code] ?? { itemId: s.itemId ?? '', pieces: s.pieces }
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-48 flex-1">
          <PickOne
            aria-label={`Hàng ứng với ${s.label}`}
            placeholder={say('Chọn món trong thực đơn')}
            options={options}
            value={draft.itemId}
            onChange={(itemId) => onDraft(s.code, { ...draft, itemId })}
          />
        </div>
        <Stepper
          name={s.label}
          label={`Một phần ${s.label} trên sàn là mấy`}
          value={draft.pieces}
          onChange={(pieces) => onDraft(s.code, { ...draft, pieces })}
        />
      </div>
    )
  }
  return (
    <>
      {fresh.length > 0 && (
        <FormSection title={`Ghép ${fresh.length} hàng của ${label}`}>
          <p className="text-muted-foreground">
            {canMatch
              ? 'Chọn hàng tương ứng. Số bên phải: một phần trên sàn là mấy cái.'
              : say('Nhờ chủ quán hoặc quản lý mọi cửa hàng ghép các hàng này.')}
          </p>
          <Paged rows={fresh} label="hàng cần ghép" inset>
            {(rows) => (
              <ul className="-my-2 divide-y">
                {rows.map((s) => (
                  <li key={s.code} className="grid gap-2 py-3">
                    <ShelfName shelf={s} />
                    {canMatch && editor(s)}
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        </FormSection>
      )}
      {matched.length > 0 && (
        <FormSection title="Hàng đã ghép">
          <Paged rows={matched} label="hàng đã ghép" inset>
            {(rows) => (
              <ul className="-my-2 divide-y">
                {rows.map((s) => (
                  <li key={s.code} className="grid gap-2 py-3">
                    <div className="flex items-start gap-3">
                      <ShelfName shelf={s} />
                      {canMatch && !drafts[s.code] && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-primary"
                          aria-label={`Sửa ghép ${s.label}`}
                          onClick={() =>
                            onDraft(s.code, { itemId: s.itemId ?? '', pieces: s.pieces })
                          }
                        >
                          Sửa
                        </Button>
                      )}
                    </div>
                    {canMatch && drafts[s.code] && editor(s)}
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        </FormSection>
      )}
    </>
  )
}

const ShelfName = ({ shelf: s }: { shelf: Shelf }) => (
  <span className="min-w-0 flex-1 break-words">
    {/* Hai phân loại thường chỉ khác nhau ở cuối tên, nên không cắt. */}
    {s.label}
    <span className="block text-muted-foreground text-xs tabular-nums">
      {s.itemId ? `là ${s.pieces} × ${s.itemName ?? ''}` : `${s.orders} đơn`}
    </span>
    {s.variants > 1 && (
      <span className="block text-warn-ink text-xs">
        Mã này dùng cho {s.variants} phân loại, kho sẽ trừ cùng một hàng
      </span>
    )}
  </span>
)

function Ready(props: {
  title: string
  rows: Planned[]
  isTicked: (order: Planned) => boolean
  locked: boolean
  onTick: (rows: Planned[], on: boolean) => void
}) {
  const { rows, isTicked, locked, onTick } = props
  if (rows.length === 0) return null
  const chosen = rows.filter(isTicked)
  return (
    <FormSection title={props.title}>
      <Tick
        checked={chosen.length === rows.length}
        locked={locked}
        onChange={(on) => onTick(rows, on)}
      >
        <span className="flex-1 font-medium">Chọn cả {formatDigits(rows.length)} đơn</span>
        <span className="font-medium tabular-nums">
          {formatVnd(chosen.reduce((sum, o) => sum + o.total, 0))}
        </span>
      </Tick>
      <Paged rows={rows} label={props.title} inset>
        {(shown) => (
          <ul className="divide-y">
            {shown.map((o) => (
              <li key={o.code}>
                <Tick checked={isTicked(o)} locked={locked} onChange={(on) => onTick([o], on)}>
                  <span className="min-w-0 flex-1">
                    <span className="block break-all">{o.code}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-muted-foreground text-xs tabular-nums">
                      {o.order.orderedAt && formatDate(o.order.orderedAt)}
                      {o.low !== undefined && (
                        <StatusPill tone="attention">Rẻ hơn giá kênh {o.low}%</StatusPill>
                      )}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatVnd(o.total)}</span>
                </Tick>
              </li>
            ))}
          </ul>
        )}
      </Paged>
    </FormSection>
  )
}

const Tick = (props: {
  checked: boolean
  locked: boolean
  onChange: (on: boolean) => void
  children: React.ReactNode
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: ô chọn của Base UI nằm bên trong
  <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-paper px-1 py-1.5 hover:bg-accent">
    <Checkbox checked={props.checked} disabled={props.locked} onCheckedChange={props.onChange} />
    {props.children}
  </label>
)

/** Đơn không ghi, từng đơn một lý do. Đơn đã có ở đây thì bấm vào mở. */
function Reasons(props: {
  title: string
  rows: Planned[]
  store: StoreView
  children?: React.ReactNode
}) {
  const tenant = useTenant()
  if (props.rows.length === 0 && !props.children) return null
  return (
    <FormSection title={props.title}>
      {props.children}
      <Paged rows={props.rows} label={props.title} inset>
        {(rows) => (
          <ul className="-my-2 divide-y">
            {rows.map((o) => (
              <li key={o.code} className="py-2">
                {o.existing ? (
                  <Link
                    to="/shops/$tenantId/orders/$orderId"
                    params={{ tenantId: tenant.id, orderId: o.existing.orderId }}
                    search={{ store: props.store.id }}
                    target="_blank"
                    className="break-all underline underline-offset-4"
                  >
                    {o.code}
                  </Link>
                ) : (
                  <span className="break-all">{o.code}</span>
                )}
                <span className="block text-muted-foreground text-sm">{o.why}</span>
              </li>
            ))}
          </ul>
        )}
      </Paged>
    </FormSection>
  )
}

function Done(props: { results: ImportResult[]; skipped: number; onAgain: () => void }) {
  const of = (state: ImportResult['state']) => props.results.filter((r) => r.state === state)
  const refused = of('REFUSED')
  return (
    <>
      <Figures
        of={[
          ['Đã ghi', of('RECORDED').length],
          ['Đã có', of('ALREADY').length],
          ['Chưa ghi', refused.length],
          ['Bỏ qua', props.skipped],
        ]}
      />
      {refused.length > 0 && (
        <FormSection
          title="Chưa ghi được"
          action={
            <Button type="button" variant="ghost" className="-my-2" onClick={props.onAgain}>
              Xem lại
            </Button>
          }
        >
          <Paged rows={refused} label="đơn chưa ghi được" inset>
            {(rows) => (
              <ul className="-my-2 divide-y">
                {rows.map((r) => (
                  <li key={r.id} className="py-2">
                    <span className="break-all">{r.code}</span>
                    <span className="block text-muted-foreground text-sm">{r.message}</span>
                  </li>
                ))}
              </ul>
            )}
          </Paged>
        </FormSection>
      )}
    </>
  )
}
