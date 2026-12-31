import { useBlocker } from '@tanstack/react-router'
import {
  BadgePercent,
  ChevronRight,
  CopyPlus,
  History,
  SearchX,
  SlidersHorizontal,
  Store,
  WandSparkles,
} from 'lucide-react'
import { useId, useState } from 'react'
import {
  putSettings,
  type SettingView,
  type SettingViewName,
  type StoreView,
  useGetCashRounding,
  useGetDiscountPolicy,
  useGetServiceCharge,
  useListSettings,
  useListStores,
} from '@/api/generated/api'
import { confirmFirst } from '@/components/confirm-dialog'
import { EmptyState } from '@/components/empty-state'
import { SearchBox } from '@/components/list-toolbar'
import { MoreMenu } from '@/components/more-menu'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { SelectMenu } from '@/components/select-menu'
import { Button } from '@/components/ui/button'
import { formatHour, formatVnd, searchKey } from '@/lib/format'
import { useAction } from '@/lib/use-action'
import { say, servesFood } from '@/lib/wording'
import { can } from '@/session/rights'
import { usePlaces } from '@/session/setting-map'
import { InShell } from '@/session/shell-slot'
import { useTenant } from '@/session/tenant'
import { AssistantSheet } from './assistant-sheet'
import { DiscountLimits, Rounding, ServiceCharge } from './bill-rules'
import { CopySheet } from './copy-sheet'
import { DayCloseDialog } from './day-close'
import { changed, type Draft, isWrong, levelOf, type Scope } from './draft'
import { type HistoryFilter, HistoryPage } from './history-page'
import {
  isEdited,
  MONEY,
  PART,
  PARTS,
  type PartKey,
  partLabel,
  partOf,
  settingKey,
  usableIn,
} from './parts'
import { Reasons, reasonLabels } from './reasons'
import { Opener, SettingRow } from './setting-row'
import { SETTING_TEXT } from './setting-text'

export type SettingsView = 'history'
export type SettingsSearch = {
  store?: string
  part?: PartKey
  view?: SettingsView
  /** Phần cấu hình đang lọc ở Lịch sử. */
  of?: HistoryFilter
}

type Props = {
  search: SettingsSearch
  onSearch: (change: (now: SettingsSearch) => SettingsSearch) => void
}

export function SettingsPage(props: Props) {
  const settings = useListSettings()
  const stores = useListStores()
  const tenant = useTenant()
  const id = useId()
  if (settings.isPending || stores.isPending) return <LoadingPage />
  if (!settings.data || !stores.data) {
    const failed = settings.data ? stores : settings
    return <LoadError error={failed.error} retry={() => void failed.refetch()} />
  }
  const { search, onSearch } = props
  const several = stores.data.length > 1
  // Địa chỉ trỏ tới cửa hàng không được giao thì coi như mức chung.
  const scope = several ? (stores.data.find((s) => s.id === search.store)?.id ?? '') : ''
  const picker = several && (
    <InShell>
      <label htmlFor={id} className="sr-only">
        Áp dụng cho
      </label>
      <PickOne
        id={id}
        className="border-line-strong font-normal"
        value={scope}
        onChange={(store) =>
          onSearch(({ store: _, ...rest }) => ({ ...rest, ...(store && { store }) }))
        }
        options={[
          { value: '', label: say('Mọi cửa hàng'), icon: Store },
          ...stores.data.map((s) => ({ value: s.id, label: s.name, icon: Store })),
        ]}
      />
    </InShell>
  )
  if (search.view === 'history' && tenant.role === 'OWNER' && !tenant.supportUntil)
    return (
      <>
        {picker}
        <HistoryPage
          settings={settings.data}
          store={stores.data.find((s) => s.id === scope)}
          several={several}
          of={search.of}
          onOf={(of) => onSearch(({ of: _, ...rest }) => ({ ...rest, ...(of && { of }) }))}
          onBack={() => onSearch(({ view: _, of: __, ...rest }) => rest)}
        />
      </>
    )
  return (
    <>
      {picker}
      <Settings
        key={scope}
        stores={stores.data}
        onHistory={() => onSearch((now) => ({ ...now, view: 'history' }))}
        all={settings.data}
        scope={scope}
        store={scope || !several ? stores.data.find((s) => !scope || s.id === scope) : undefined}
        part={search.part ?? 'features'}
        onPart={(part) => onSearch((now) => ({ ...now, part }))}
      />
    </>
  )
}

function Settings(props: {
  all: SettingView[]
  scope: Scope
  /** Cửa hàng đang đặt. Trống: đang đặt chung cho nhiều cửa hàng. */
  store: StoreView | undefined
  stores: StoreView[]
  part: PartKey
  onPart: (part: PartKey) => void
  onHistory: () => void
}) {
  const { scope, store } = props
  const { role, trade, supportUntil } = useTenant()
  const mayEdit = role === 'OWNER' && !supportUntil
  const { run, busy } = useAction()
  const [draft, setDraft] = useState<Draft>({})
  const [find, setFind] = useState('')
  const [opened, setOpened] = useState<'assistant' | 'copy'>()
  const [onlyEdited, setOnlyEdited] = useState(false)
  const [lastPart, setLastPart] = useState(props.part)
  // Tìm nhanh mở phần khác thì bỏ chữ đang tìm ở đây, nếu không phần đó bị che.
  if (lastPart !== props.part) {
    setLastPart(props.part)
    setFind('')
    setOnlyEdited(false)
  }
  const places = usePlaces(scope || undefined)
  const food = servesFood(trade)
  const usable = usableIn(props.all, food, scope)
  const parts = PARTS.filter(
    (p) => p === 'money' || (p === 'reasons' && !scope) || usable.some((s) => partOf(s) === p),
  )
  const part = parts.includes(props.part) ? props.part : 'features'
  const count = Object.keys(draft).length
  useBlocker({
    shouldBlockFn: async ({ current, next }) =>
      count > 0 &&
      (current.pathname !== next.pathname ||
        (current.search as SettingsSearch).store !== (next.search as SettingsSearch).store ||
        (next.search as SettingsSearch).view === 'history') &&
      !(await confirmFirst({
        title: `Bỏ ${count} thay đổi chưa lưu?`,
        detail: 'Thiết lập giữ như lần lưu trước.',
        stay: 'Ở lại',
        go: 'Bỏ thay đổi',
      })),
    enableBeforeUnload: count > 0,
  })

  const isOn = (name: SettingViewName) => {
    const s = props.all.find((one) => one.name === name)
    return !s || levelOf(s, scope, draft) !== 0
  }
  const key = searchKey(find)
  const finding = key !== ''
  const edited = usable.filter((s) => isEdited(s, scope))
  const visible = usable.filter((s) => {
    // Đang trả về mặc định thì hàng vẫn ở lại cho tới khi lưu.
    if (onlyEdited && !finding) return edited.includes(s) || s.name in draft
    const { under } = SETTING_TEXT[s.name]
    return (
      (!under || isOn(under)) && (finding ? settingKey(s.name).includes(key) : partOf(s) === part)
    )
  })
  const elsewhere = finding ? places.filter((p) => p.text.includes(key)) : []
  const wrong = usable.filter((s) => s.name in draft && isWrong(s, levelOf(s, scope, draft)))
  const label = (p: PartKey) => partLabel(p, food)

  const show = (p: PartKey) => {
    setFind('')
    setOnlyEdited(false)
    props.onPart(p)
  }
  const save = () => {
    const first = wrong[0]
    if (first) {
      show(partOf(first))
      return
    }
    const changes = Object.entries(draft).map(([name, value]) => ({
      name: name as SettingViewName,
      value: value === '' ? null : value,
    }))
    void run(
      'Chưa lưu được thiết lập',
      async () => {
        await putSettings({ storeId: scope || null, changes })
      },
      'Đã lưu thiết lập',
    ).then((ok) => ok && setDraft({}))
  }

  const reasonsFound = !scope && reasonLabels().some((r) => searchKey(`Lý do ${r}`).includes(key))
  const fits = (text: string) => !finding || searchKey(text).includes(key)
  const moneyFound = moneyLabels(!scope, true, food).some(fits)
  const shown =
    finding || onlyEdited
      ? parts.filter(
          (p) =>
            (finding && p === 'reasons' && reasonsFound) ||
            (finding && p === 'money' && moneyFound) ||
            visible.some((s) => partOf(s) === p),
        )
      : [part]
  return (
    <>
      <PageHeader
        title="Thiết lập"
        hint="Người xin không tự duyệt, đếm két trước khi thấy số máy, và nhật ký thì luôn bật, không tắt được."
        detail={mayEdit ? scope && `Chỉ áp cho ${store?.name}` : say('Chỉ chủ quán đổi được.')}
        action={
          mayEdit && (
            <>
              <Button variant="secondary" onClick={() => setOpened('assistant')}>
                <WandSparkles aria-hidden />
                Trợ lý
              </Button>
              <MoreMenu
                items={[
                  { label: 'Lịch sử', icon: History, onClick: props.onHistory },
                  ...(props.stores.length > 1
                    ? [
                        {
                          label: say('Chép sang cửa hàng khác'),
                          icon: CopyPlus,
                          onClick: () => setOpened('copy'),
                        },
                      ]
                    : []),
                ]}
              />
            </>
          )
        }
      />
      <div className="bleed pad flex flex-wrap items-center gap-2 border-b py-2 md:py-3">
        <SearchBox label="Tìm thiết lập" value={find} onChange={(e) => setFind(e.target.value)} />
        <span aria-hidden className="w-full md:hidden" />
        {!finding && (
          <SelectMenu
            label="Phần"
            className="min-w-0 flex-1 md:hidden"
            value={part}
            options={parts.map((p) => ({ key: p, label: label(p), icon: PART[p].icon }))}
            onChange={show}
          />
        )}
        {!finding && (edited.length > 0 || onlyEdited) && (
          <button
            type="button"
            className="chip shrink-0"
            aria-pressed={onlyEdited}
            onClick={() => setOnlyEdited((now) => !now)}
          >
            Đã chỉnh <span className="chip-count">{edited.length}</span>
          </button>
        )}
      </div>
      <div className="split md:grid md:grid-cols-[13rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Phần thiết lập" className="border-r max-md:hidden md:px-3! md:py-4">
          <ul className="grid gap-0.5">
            {parts.map((p) => {
              const { icon: Icon } = PART[p]
              const typed = usable.some((s) => s.name in draft && partOf(s) === p)
              return (
                <li key={p}>
                  <button
                    type="button"
                    aria-pressed={!finding && !onlyEdited && p === part}
                    onClick={() => show(p)}
                    className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left font-normal text-secondary-foreground outline-none transition-colors hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring aria-pressed:bg-tint aria-pressed:text-tint-ink"
                  >
                    <Icon aria-hidden className="size-4.5 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{label(p)}</span>
                    {typed && (
                      <span className="size-2 rounded-full bg-primary">
                        <span className="sr-only">, có thay đổi chưa lưu</span>
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="max-w-3xl pb-6">
          {onlyEdited && !finding && shown.length === 0 && (
            <EmptyState
              icon={SlidersHorizontal}
              title="Mọi mức đang như mặc định."
              action={
                <Button variant="secondary" onClick={() => setOnlyEdited(false)}>
                  Xem tất cả
                </Button>
              }
            />
          )}
          {finding && shown.length + elsewhere.length === 0 && (
            <EmptyState
              icon={SearchX}
              title="Không có thiết lập nào khớp."
              action={
                <Button variant="secondary" onClick={() => setFind('')}>
                  Bỏ tìm
                </Button>
              }
            />
          )}
          {shown.map((p) => (
            <section key={p} aria-label={label(p)} className="pt-4">
              <h2 className="display text-sm">{label(p)}</h2>
              {PART[p].detail && <p className="text-muted-foreground text-sm">{PART[p].detail}</p>}
              <ul className="divide-y">
                {p === 'money' && !onlyEdited && (
                  <Money store={store} shop={!scope} mayEdit={mayEdit} food={food} fits={fits} />
                )}
                {p === 'reasons' && <Reasons mayEdit={mayEdit} />}
                {visible
                  .filter((s) => partOf(s) === p)
                  .map((s) => (
                    <SettingRow
                      key={s.name}
                      setting={s}
                      scope={scope}
                      value={levelOf(s, scope, draft)}
                      onChange={
                        mayEdit
                          ? (value) => setDraft((now) => changed(now, s, scope, value))
                          : undefined
                      }
                    />
                  ))}
              </ul>
            </section>
          ))}
          {elsewhere.length > 0 && (
            <section aria-label="Ở màn khác" className="pt-4">
              <h2 className="display text-sm">Ở màn khác</h2>
              <ul className="divide-y">
                {elsewhere.map(({ key, label: name, page, icon: Icon, open }) => (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={open}
                      className="flex min-h-12 w-full items-center gap-3 rounded-lg py-2 text-left outline-none transition-colors hover:text-primary focus-visible:ring-3 focus-visible:ring-ring"
                    >
                      <Icon aria-hidden className="size-5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 flex-1 break-words font-normal">{name}</span>
                      <span className="shrink-0 text-muted-foreground text-sm">{page}</span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
      {opened === 'assistant' && <AssistantSheet onClose={() => setOpened(undefined)} />}
      {opened === 'copy' && (
        <CopySheet stores={props.stores} from={scope} onClose={() => setOpened(undefined)} />
      )}
      {count > 0 && (
        <div className="bleed pad sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t bg-card py-3 md:bottom-0 md:rounded-b-tile">
          <span role="status" className="min-w-0 flex-1 font-normal">
            {wrong.length > 0 ? `${wrong.length} mức chưa đúng` : `${count} thay đổi`}
          </span>
          <Button variant="secondary" disabled={busy} onClick={() => setDraft({})}>
            Bỏ
          </Button>
          <Button disabled={busy} onClick={save}>
            {wrong.length > 0 ? 'Xem mức sai' : 'Lưu thiết lập'}
          </Button>
        </div>
      )}
    </>
  )
}

const moneyLabels = (shop: boolean, store: boolean, food: boolean) => [
  ...(shop ? [MONEY.close] : []),
  ...(store ? [MONEY.discount, MONEY.rounding, ...(food ? [MONEY.service] : [])] : []),
]

/** Các mức về tiền đứng riêng: mỗi cái một hộp vì có hậu quả phải đọc trước khi lưu. */
function Money(props: {
  store: StoreView | undefined
  shop: boolean
  mayEdit: boolean
  food: boolean
  fits: (label: string) => boolean
}) {
  const { store, mayEdit, fits } = props
  const { dayClosesAt } = useTenant()
  const [closing, setClosing] = useState(false)
  return (
    <>
      {props.shop && fits(MONEY.close) && (
        <Opener
          label={MONEY.close}
          hint="Bán trước giờ này vẫn tính cho hôm trước."
          value={formatHour(dayClosesAt)}
          onOpen={mayEdit ? () => setClosing(true) : undefined}
        />
      )}
      {store ? (
        <StoreMoney store={store} mayEdit={mayEdit} food={props.food} fits={fits} />
      ) : (
        moneyLabels(false, true, props.food).some(fits) && (
          <li className="flex items-center gap-3 py-3 text-muted-foreground">
            <BadgePercent aria-hidden className="size-5 shrink-0" />
            {say(
              props.food
                ? 'Mức giảm giá, phí dịch vụ, làm tròn: chọn một cửa hàng ở đầu trang.'
                : 'Mức giảm giá, làm tròn: chọn một cửa hàng ở đầu trang.',
            )}
          </li>
        )
      )}
      {closing && <DayCloseDialog onClose={() => setClosing(false)} />}
    </>
  )
}

function StoreMoney({
  store,
  mayEdit,
  food,
  fits,
}: {
  store: StoreView
  mayEdit: boolean
  food: boolean
  fits: (label: string) => boolean
}) {
  const gives = can(useTenant(), 'DISCOUNT')
  const discount = useGetDiscountPolicy(store.id, { query: { enabled: gives } }).data
  const service = useGetServiceCharge(store.id).data
  const rounding = useGetCashRounding(store.id).data
  const [open, setOpen] = useState<'discount' | 'service' | 'rounding'>()
  const close = () => setOpen(undefined)
  const opener = (what: typeof open) => (mayEdit ? () => setOpen(what) : undefined)
  return (
    <>
      {gives && fits(MONEY.discount) && (
        <Opener
          label={MONEY.discount}
          hint="Quá mức thì phải có người khác duyệt."
          value={
            discount && `Thu ngân ${discount.cashierPercent}%, quản lý ${discount.managerPercent}%`
          }
          onOpen={opener('discount')}
        />
      )}
      {food && fits(MONEY.service) && (
        <Opener
          label={MONEY.service}
          value={service && (service.percent ? `${service.percent}%` : 'Không thu')}
          onOpen={opener('service')}
        />
      )}
      {fits(MONEY.rounding) && (
        <Opener
          label={MONEY.rounding}
          value={rounding && (rounding.unit ? `Dưới ${formatVnd(rounding.unit)}` : 'Không')}
          onOpen={opener('rounding')}
        />
      )}
      {open === 'discount' && <DiscountLimits store={store} onClose={close} />}
      {open === 'service' && <ServiceCharge store={store} onClose={close} />}
      {open === 'rounding' && <Rounding store={store} onClose={close} />}
    </>
  )
}
