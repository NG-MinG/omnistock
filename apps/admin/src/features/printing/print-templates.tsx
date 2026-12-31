import { useQueryClient } from '@tanstack/react-query'
import { useBlocker } from '@tanstack/react-router'
import { Copy, Eye, LayoutTemplate, PencilLine, Printer, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  getListPrintTemplatesQueryKey,
  listPrintTemplates,
  type PrintTemplateView,
  putPrintTemplate,
  type StoreView,
  useListPrintTemplates,
  useListStores,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { CheckGrid } from '@/components/check-grid'
import { ChoiceGrid } from '@/components/choice-grid'
import { confirmFirst } from '@/components/confirm-dialog'
import { LabeledField } from '@/components/labeled-field'
import { type MoreItem, MoreMenu } from '@/components/more-menu'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PickOne } from '@/components/pick-one'
import { SelectMenu } from '@/components/select-menu'
import { Button } from '@/components/ui/button'
import { toast } from '@/components/ui/toast'
import { ViewSwitch } from '@/components/view-switch'
import { useVersionedSave } from '@/lib/versioned-save'
import { say, servesFood } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import {
  KIND_ICONS,
  KIND_NAMES,
  kindsFor,
  PAPER_NAMES,
  PART_NAMES,
  type Paper,
  type Part,
  type PrintKind,
} from './labels'
import { type LayoutBlock, PRESETS } from './layout'
import { type KeyedBlock, keyed, LayoutEditor, unkeyed } from './layout-editor'
import { usePrinting } from './printing'
import { SAMPLE_NAMES, SAMPLE_PRINT, type Sample, sampleOf } from './samples'
import { SlipPaper } from './slip'

export function PrintTemplates({ store }: { store: StoreView }) {
  const tenant = useTenant()
  const templates = useListPrintTemplates(store.id)
  const [kind, setKind] = useState<PrintKind>('BILL')
  if (templates.isPending) return <LoadingPage shape="rows" />
  const template = templates.data?.find((t) => t.kind === kind)
  if (!template) {
    return <LoadError error={templates.error} retry={() => void templates.refetch()} />
  }
  return (
    <Editor
      key={kind}
      store={store}
      template={template}
      kinds={kindsFor(servesFood(tenant.trade))}
      onKind={setKind}
    />
  )
}

type Form = { paper: Paper; shown: Part[]; blocks: KeyedBlock[] }
const toForm = (t: PrintTemplateView): Form => ({
  paper: t.paper,
  shown: t.parts.filter((p) => !t.hidden.includes(p)),
  blocks: keyed(t.layout),
})

const UNSAVED = {
  title: 'Bỏ thay đổi ở mẫu in?',
  detail: 'Mẫu giữ như lần lưu trước.',
  stay: 'Ở lại',
  go: 'Bỏ thay đổi',
}

type Props = {
  store: StoreView
  template: PrintTemplateView
  kinds: PrintKind[]
  onKind: (kind: PrintKind) => void
}

/** Trái: sửa. Phải: đúng tờ giấy sẽ ra, đổi theo từng phím gõ. Màn hẹp thì xem từng bên. */
function Editor({ store, template, kinds, onKind }: Props) {
  const queries = useQueryClient()
  const { tryOut } = usePrinting()
  const { kind, parts } = template
  const own = template.layout.length > 0
  const form = useForm<Form>({ defaultValues: toForm(template) })
  const { paper, shown, blocks } = form.watch()
  const { isDirty, isSubmitting } = form.formState
  const [picked, setPicked] = useState<string | null>(null)
  const [sample, setSample] = useState<Sample>('REGULAR')
  const [side, setSide] = useState<'edit' | 'preview'>('edit')
  const [copying, setCopying] = useState(false)
  const paperView = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const view = paperView.current
    const at = picked && view?.querySelector('.slip-picked')?.getBoundingClientRect()
    if (!view || !at) return
    const { top, bottom } = view.getBoundingClientRect()
    if (at.top < top || at.bottom > bottom) view.scrollTop += at.top - top - 80
  }, [picked])
  const name = KIND_NAMES[kind].toLowerCase()
  const look = { paper, parts, hidden: parts.filter((p) => !shown.includes(p)), layout: blocks }
  const setBlocks = (next: KeyedBlock[]) => form.setValue('blocks', next, { shouldDirty: true })

  const { submit, notice } = useVersionedSave<Form, PrintTemplateView>({
    form,
    original: template,
    toForm,
    save: async (values, version) => {
      const empty = values.blocks.find((b) => b.type === 'TEXT' && !b.text?.trim())
      if (empty) setPicked(empty.key)
      const saved = await putPrintTemplate(store.id, kind, {
        paper: values.paper,
        hidden: own ? [] : parts.filter((p) => !values.shown.includes(p)),
        layout: own ? unkeyed(values.blocks) : null,
        version: version ?? 0,
      })
      form.reset(toForm(saved))
      setPicked(null)
      return saved
    },
    reload: async () => (await listPrintTemplates(store.id)).find((t) => t.kind === kind) ?? null,
    describe: (t) =>
      [
        `giấy ${PAPER_NAMES[t.paper]}`,
        ...(own ? [`${t.layout.length} khối`] : []),
        ...(t.hidden.length > 0
          ? [`tắt ${t.hidden.map((p) => PART_NAMES[p].toLowerCase()).join(', ')}`]
          : []),
      ].join(', '),
    onSaved: async () => {
      toast.add({ type: 'success', title: `Đã lưu mẫu ${name}` })
      await queries.invalidateQueries({ queryKey: getListPrintTemplatesQueryKey(store.id) })
    },
  })

  useBlocker({
    shouldBlockFn: async () => isDirty && !(await confirmFirst(UNSAVED)),
    enableBeforeUnload: isDirty,
  })

  async function use(layout: LayoutBlock[]) {
    if (isDirty && !(await confirmFirst(UNSAVED))) return
    setBlocks(keyed(layout))
    setPicked(null)
  }
  const stores = useListStores()
  const others = (stores.data ?? []).filter((s) => s.id !== store.id)
  const more: MoreItem[] = !own
    ? []
    : [
        ...PRESETS.map((p) => ({
          label: `Dùng mẫu ${p.name}`,
          icon: LayoutTemplate,
          onClick: () => void use(p.build(template)),
        })),
        ...(others.length > 0
          ? [
              {
                label: say('Chép sang cửa hàng khác'),
                icon: Copy,
                onClick: () => setCopying(true),
              },
            ]
          : []),
        {
          label: 'Về mặc định',
          icon: RotateCcw,
          onClick: () => void use(template.standard.map((type) => ({ type }))),
        },
      ]

  return (
    <>
      <div className="py-4 lg:hidden">
        <ViewSwitch
          named
          label="Sửa hoặc xem trước"
          current={side}
          onChange={setSide}
          views={[
            { key: 'edit', label: 'Sửa', icon: PencilLine },
            { key: 'preview', label: 'Xem trước', icon: Eye },
          ]}
        />
      </div>
      <div className="split max-lg:border-t lg:grid lg:grid-cols-[24rem_minmax(0,1fr)]">
        <form
          className={`grid content-start gap-5 py-5 lg:border-r ${side === 'edit' ? '' : 'max-lg:hidden'}`}
          onSubmit={form.handleSubmit((values) => submit(values))}
        >
          <PickOne
            aria-label="Loại phiếu"
            value={kind}
            onChange={async (next) => {
              if (next !== kind && (!isDirty || (await confirmFirst(UNSAVED)))) onKind(next)
            }}
            options={kinds.map((k) => ({ value: k, label: KIND_NAMES[k], icon: KIND_ICONS[k] }))}
          />
          <ChoiceGrid
            legend="Khổ giấy"
            columns={4}
            value={paper}
            onChange={(value) => form.setValue('paper', value, { shouldDirty: true })}
            options={(Object.keys(PAPER_NAMES) as Paper[]).map((p) => ({
              value: p,
              label: PAPER_NAMES[p],
            }))}
          />
          {own && (
            <LayoutEditor
              template={template}
              blocks={blocks}
              onChange={setBlocks}
              picked={picked}
              onPick={setPicked}
            />
          )}
          {!own && parts.length > 0 && (
            <CheckGrid
              legend="Có trên phiếu"
              narrow
              values={shown}
              onChange={(values) =>
                // Giữ thứ tự cố định để bật rồi tắt lại không tính là đã sửa.
                form.setValue(
                  'shown',
                  parts.filter((p) => values.includes(p)),
                  { shouldDirty: true },
                )
              }
              options={parts.map((p) => ({ value: p, label: PART_NAMES[p] }))}
            />
          )}
          <div className="sticky bottom-0 z-10 -mx-(--pad) grid gap-3 border-t bg-card px-(--pad) py-3 max-md:bottom-16">
            {notice}
            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={!isDirty || isSubmitting}>
                Lưu mẫu
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  void tryOut({ store, look, printed: SAMPLE_PRINT, body: sampleOf(kind, sample) })
                }
              >
                <Printer aria-hidden />
                In thử
              </Button>
              <MoreMenu items={more} label="Việc khác với mẫu" />
            </div>
          </div>
        </form>
        <section
          aria-label={`Xem trước ${KIND_NAMES[kind]}`}
          className={`min-w-0 bg-muted ${side === 'preview' ? '' : 'max-lg:hidden'}`}
        >
          {/* Danh sách khối dài hơn màn hình, nên tờ phiếu đứng yên và tự cuộn riêng. */}
          <div
            ref={paperView}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: vùng cuộn phải tới được bằng bàn phím
            tabIndex={0}
            className="overflow-x-auto py-6 outline-none focus-visible:inset-ring-2 focus-visible:inset-ring-primary lg:sticky lg:top-15 lg:max-h-[calc(100dvh-3.75rem)] lg:overflow-y-auto"
          >
            {own && (
              <SelectMenu
                label="Dữ liệu mẫu"
                value={sample}
                onChange={setSample}
                className="mx-auto mb-5"
                options={(Object.keys(SAMPLE_NAMES) as Sample[]).map((key) => ({
                  key,
                  label: SAMPLE_NAMES[key],
                }))}
              />
            )}
            {/* biome-ignore lint/a11y/useKeyWithClickEvents: lối tắt cho chuột; bàn phím chọn khối ở danh sách */}
            {/* biome-ignore lint/a11y/noStaticElementInteractions: như trên */}
            <div
              className={`mx-auto h-fit w-fit lift-2 slip-view-${paper}`}
              onClick={(e) => {
                const at = (e.target as Element).closest('[data-block]')?.getAttribute('data-block')
                const block = at ? blocks[Number(at)] : undefined
                if (!block) return
                setPicked(block.key)
                setSide('edit')
              }}
            >
              <SlipPaper
                store={store}
                look={look}
                printed={SAMPLE_PRINT}
                picked={blocks.findIndex((b) => b.key === picked)}
              >
                {sampleOf(kind, sample)}
              </SlipPaper>
            </div>
          </div>
        </section>
      </div>
      {copying && (
        <CopyDialog
          kind={kind}
          stores={others}
          paper={paper}
          layout={unkeyed(blocks)}
          onClose={() => setCopying(false)}
        />
      )}
    </>
  )
}

function CopyDialog(props: {
  kind: PrintKind
  stores: StoreView[]
  paper: Paper
  layout: LayoutBlock[]
  onClose: () => void
}) {
  const { kind, stores, paper, layout, onClose } = props
  const [to, setTo] = useState(stores.length === 1 ? (stores[0]?.id ?? '') : '')
  const target = stores.find((s) => s.id === to)
  const name = KIND_NAMES[kind].toLowerCase()
  return (
    <ActionDialog
      title={`Chép mẫu ${name}`}
      description={
        target
          ? `Mẫu ${name} của ${target.name} sẽ bị thay bằng mẫu đang sửa.`
          : say('Chọn cửa hàng nhận mẫu này.')
      }
      submitLabel="Chép mẫu"
      onClose={onClose}
      onDone={() => toast.add({ type: 'success', title: `Đã chép mẫu sang ${target?.name}` })}
      onSubmit={async () => {
        if (!target) return say('Chọn cửa hàng')
        const now = (await listPrintTemplates(target.id)).find((t) => t.kind === kind)
        await putPrintTemplate(target.id, kind, {
          paper,
          hidden: [],
          layout,
          version: now?.version ?? 0,
        })
        return undefined
      }}
    >
      <LabeledField label={say('Cửa hàng')} required>
        {(c) => (
          <PickOne
            {...c}
            value={to}
            onChange={setTo}
            placeholder={say('Chọn cửa hàng')}
            options={stores.map((s) => ({ value: s.id, label: s.name }))}
          />
        )}
      </LabeledField>
    </ActionDialog>
  )
}
