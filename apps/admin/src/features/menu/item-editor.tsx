import { zodResolver } from '@hookform/resolvers/zod'
import { History } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, type UseFormReturn, useForm } from 'react-hook-form'
import { z } from 'zod'
import { type ItemView, type Menu, putItem } from '@/api/generated/api'
import { ActiveField } from '@/components/active-field'
import { BarcodeInput } from '@/components/barcode-input'
import { CheckGrid } from '@/components/check-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { MoneyInput } from '@/components/money-input'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { PickOne } from '@/components/pick-one'
import { SuggestInput } from '@/components/suggest-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from '@/components/ui/toast'
import { UnitInput } from '@/components/unit-input'
import { codesProblem, splitCodes } from '@/lib/barcode'
import { formatVnd } from '@/lib/format'
import { MEASURES, type Measure } from '@/lib/measure'
import { useVersionedSave } from '@/lib/versioned-save'
import { say } from '@/lib/wording'
import { useTenant } from '@/session/tenant'
import { ChannelsField, useItemChannels } from './channels-field'
import { ComboFields } from './combo-fields'
import { codesIn, SERVICE_UNITS, UNITS } from './goods'
import { MeasureField } from './measure-field'
import { useMenuCache } from './menu-cache'
import { PriceHistory } from './price-history'
import { TierFields } from './tier-fields'
import { type TierDraft, tiersProblem, toDrafts, toTiers } from './tiers'
import { WarrantyField } from './warranty-field'

const EXAMPLES = {
  service: 'Cắt tóc nam',
  goods: 'Nước suối 500 ml',
  combo: 'Combo trưa',
  dish: 'Phở bò tái',
}

export const price = z
  .number({
    get error() {
      return say('Nhập giá, món miễn phí thì nhập 0')
    },
  })
  .int()
  .min(0)
  .max(1_000_000_000, 'Giá tối đa 1 tỷ đồng')

const goodsSchema = z.object({
  unit: z.string().trim().min(1, 'Nhập đơn vị').max(20, 'Tối đa 20 ký tự'),
  codes: z.string().superRefine((text, check) => {
    const problem = codesProblem(splitCodes(text))
    if (problem) check.addIssue({ code: 'custom', message: problem })
  }),
  /** Hàng gốc nếu đây là thùng, lốc. */
  packOf: z.string(),
  packSize: z.number({ error: 'Nhập một số' }).int('Nhập số nguyên').min(2, 'Từ 2').max(10_000),
  /** Cắt tóc, công lắp đặt: bán như hàng nhưng không có tồn. */
  service: z.boolean(),
  tiers: z.custom<TierDraft[]>(),
  /** Trống là không ghi serial. */
  warrantyMonths: z.number().nullable(),
})

const fields = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => say('Nhập tên món') })
    .max(200, 'Tối đa 200 ký tự'),
  categoryId: z.string().min(1, { error: () => say('Chọn nhóm món') }),
  price,
  description: z.string().trim().max(500, 'Tối đa 500 ký tự'),
  position: z.number({ error: 'Nhập một số' }).int('Nhập số nguyên').min(0).max(1_000_000),
  active: z.boolean(),
  optionGroupIds: z.array(z.string()).max(20, 'Tối đa 20 nhóm'),
  photoId: z.string().nullable(),
  /** Trống là món phải nấu, pha. */
  goods: goodsSchema.nullable(),
  /** Trống là bán theo cái, theo phần. */
  measure: z.custom<Measure>().nullable(),
  /** Trống là món thường, có danh sách là combo. */
  parts: z
    .array(z.object({ itemId: z.string(), quantity: z.number() }))
    .refine((parts) => parts.reduce((sum, p) => sum + p.quantity, 0) >= 2, 'Cần ít nhất 2 phần')
    .nullable(),
})
const schema = fields.superRefine(({ goods, price }, check) => {
  const message = goods && tiersProblem(goods.tiers, price)
  if (message) check.addIssue({ code: 'custom', message, path: ['goods', 'tiers'] })
})
type Values = z.infer<typeof fields>

const NEW_GOODS = {
  unit: 'cái',
  codes: '',
  packOf: '',
  packSize: 24,
  service: false,
  tiers: [],
  warrantyMonths: null,
} satisfies Values['goods']
const NEW_SERVICE = { ...NEW_GOODS, unit: 'lần', service: true }

const toForm = (item: ItemView): Values => ({
  name: item.name,
  categoryId: item.categoryId,
  price: item.price,
  description: item.description ?? '',
  position: item.position,
  active: item.active,
  optionGroupIds: item.optionGroupIds,
  photoId: item.photoId ?? null,
  goods: item.goods
    ? {
        unit: item.goods.unit,
        codes: item.goods.barcodes.join(' '),
        packOf: item.goods.pack?.itemId ?? '',
        packSize: item.goods.pack?.size ?? 24,
        service: !!item.goods.service,
        tiers: toDrafts(item.goods.tiers),
        warrantyMonths: item.goods.warrantyMonths ?? null,
      }
    : null,
  measure: item.measure ?? null,
  parts: item.parts?.length ? item.parts : null,
})

type Props = {
  id: string
  original: ItemView | null
  categoryId?: string
  /** Tạo mới thì mở sẵn là hàng hóa. */
  asGoods?: boolean
  /** Tạo mới thì mở sẵn là dịch vụ. */
  asService?: boolean
  /** Tạo mới thì mở sẵn là combo. */
  asCombo?: boolean
  menu: Menu
  onClose: () => void
  /** Lưu xong thì mở phiếu trống mới, giữ nguyên nhóm. */
  onAgain?: (categoryId: string) => void
}

export function ItemEditor(props: Props) {
  const { id, original, categoryId, asGoods, asService, asCombo, menu, onClose, onAgain } = props
  const tenant = useTenant()
  const cache = useMenuCache()
  const photo = usePickedPhoto()
  const channels = useItemChannels(original ? [id] : [])
  const again = useRef(false)
  const [historyShown, setHistoryShown] = useState(false)
  const category = categoryId ?? menu.categories[0]?.id ?? ''
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: original
      ? toForm(original)
      : {
          name: '',
          categoryId: category,
          description: '',
          active: true,
          optionGroupIds: [],
          photoId: null,
          goods: asService
            ? NEW_SERVICE
            : asGoods || (tenant.trade === 'RETAIL' && !asCombo)
              ? NEW_GOODS
              : null,
          measure: null,
          parts: asCombo ? [] : null,
          position: 1 + Math.max(-1, ...menu.items.map((i) => i.position)),
        },
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, ItemView>({
    form,
    original,
    toForm,
    save: async ({ description, goods: sold, parts: inside, measure, ...values }, version) => {
      const weighed = measure !== null
      const saved = await putItem(id, {
        ...values,
        id,
        measure,
        description: description || null,
        photoId: await photo.upload(values.photoId),
        optionGroupIds: sold ? [] : values.optionGroupIds,
        ...(sold && {
          goods: {
            unit: measure ? MEASURES[measure].unit : sold.unit,
            barcodes: splitCodes(sold.codes),
            service: sold.service,
            tiers: weighed ? [] : toTiers(sold.tiers),
            warrantyMonths: weighed || sold.packOf || sold.service ? null : sold.warrantyMonths,
            ...(sold.packOf &&
              !weighed &&
              !sold.service && { pack: { itemId: sold.packOf, size: sold.packSize } }),
          },
        }),
        parts: inside ?? [],
        version,
      })
      await channels.save([id])
      return saved
    },
    reload: async () => (await cache.latest()).items.find((i) => i.id === id) ?? null,
    describe: (i) => `${i.name}, ${formatVnd(i.price)}, ${i.active ? 'đang bán' : 'ngừng bán'}`,
    onSaved: async () => {
      await cache.changed()
      if (again.current && onAgain) {
        toast.add({ type: 'success', title: `Đã lưu ${form.getValues('name')}` })
        onAgain(form.getValues('categoryId'))
      } else onClose()
    },
  })
  const newPrice = form.watch('price')
  const goods = form.watch('goods')
  const parts = form.watch('parts')
  const measure = form.watch('measure')
  const thing = goods?.service ? 'dịch vụ' : goods ? 'hàng' : parts ? 'combo' : say('món')

  return (
    <EditorSheet
      title={original ? original.name : thing === 'hàng' ? 'Thêm hàng hóa' : `Thêm ${thing}`}
      submitLabel={`Lưu ${thing}`}
      dirty={isDirty || !!photo.picked || channels.dirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
      {...(onAgain && { again })}
      aside={
        <>
          <FormSection>
            <PhotoField
              photo={photo}
              photoId={form.watch('photoId')}
              name={form.watch('name')}
              onRemove={() => form.setValue('photoId', null, { shouldDirty: true })}
            />
            <LabeledField label="Nhóm" required error={errors.categoryId?.message}>
              {(c) => (
                <Controller
                  control={form.control}
                  name="categoryId"
                  render={({ field }) => (
                    <PickOne
                      {...c}
                      {...field}
                      placeholder="Chọn nhóm"
                      options={menu.categories.map((g) => ({ value: g.id, label: g.name }))}
                    />
                  )}
                />
              )}
            </LabeledField>
            <LabeledField
              label="Thứ tự hiện"
              hint="Số nhỏ hiện trước."
              error={errors.position?.message}
            >
              {(c) => (
                <UnitInput
                  unit=""
                  placeholder="1"
                  {...c}
                  inputMode="numeric"
                  {...form.register('position', { valueAsNumber: true })}
                />
              )}
            </LabeledField>
          </FormSection>
          <FormSection>
            <ActiveField
              label="Đang bán"
              hint={say('Tắt khi quán bỏ món này. Hết tạm trong ngày thì báo hết ở từng cửa hàng.')}
              checked={form.watch('active')}
              onChange={(on) => form.setValue('active', on, { shouldDirty: true })}
            />
          </FormSection>
          <ChannelsField channels={channels} />
        </>
      }
    >
      <FormSection title="Thông tin chung">
        <LabeledField label={`Tên ${thing}`} required error={errors.name?.message}>
          {(c) => (
            <Input
              {...c}
              autoComplete="off"
              placeholder={
                EXAMPLES[goods?.service ? 'service' : goods ? 'goods' : parts ? 'combo' : 'dish']
              }
              {...form.register('name')}
            />
          )}
        </LabeledField>
        <LabeledField
          label={`Giá ${measure ? `một ${MEASURES[measure].unit}` : 'bán'} (đã gồm thuế)`}
          required
          error={errors.price?.message}
          hint={
            original && newPrice !== original.price
              ? say(`Giá cũ ${formatVnd(original.price)}. Cửa hàng có giá riêng không đổi theo.`)
              : undefined
          }
        >
          {(c) => (
            <div className="flex items-center gap-2">
              <div className="w-48">
                <Controller
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <MoneyInput placeholder="50.000" step={1000} {...c} {...field} />
                  )}
                />
              </div>
              {original && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-primary"
                  onClick={() => setHistoryShown(true)}
                >
                  <History aria-hidden />
                  Lịch sử giá
                </Button>
              )}
            </div>
          )}
        </LabeledField>
        <LabeledField label="Mô tả" error={errors.description?.message}>
          {(c) => (
            <Textarea
              placeholder={say('Có gì trong món, khách nên biết gì')}
              {...c}
              rows={2}
              {...form.register('description')}
            />
          )}
        </LabeledField>
      </FormSection>
      {parts ? (
        <FormSection title={say('Món trong combo')}>
          <ComboFields
            menu={menu}
            comboId={id}
            parts={parts}
            price={newPrice}
            error={errors.parts?.message ?? errors.parts?.root?.message}
            onChange={(next) =>
              form.setValue('parts', next, { shouldDirty: true, shouldValidate: next.length > 1 })
            }
          />
        </FormSection>
      ) : (
        <FormSection title={goods?.service ? 'Dịch vụ' : goods ? 'Hàng hóa' : 'Cách bán'}>
          {/* Đã theo dõi tồn thì không quay lại thành món nấu được. */}
          {!original?.goods && !(tenant.trade === 'RETAIL' && goods) && (
            <ActiveField
              label={say('Bán nguyên món')}
              hint="Lon nước, áo, bánh gói: không qua bếp, kho tự trừ."
              checked={!!goods}
              onChange={(on) =>
                form.setValue('goods', on ? NEW_GOODS : null, { shouldDirty: true })
              }
            />
          )}
          {!original?.goods && goods && (
            <ActiveField
              label="Là dịch vụ"
              hint="Cắt tóc, công lắp đặt: tính tiền như hàng, không có tồn kho."
              checked={goods.service}
              onChange={(on) =>
                form.setValue(
                  'goods',
                  { ...(on ? NEW_SERVICE : NEW_GOODS), codes: goods.codes, tiers: goods.tiers },
                  { shouldDirty: true },
                )
              }
            />
          )}
          <MeasureField
            value={measure}
            // Sổ kho của hàng đã tạo tính theo đơn vị cũ.
            locked={!!original?.goods}
            onChange={(next) => form.setValue('measure', next, { shouldDirty: true })}
          />
          {goods && <GoodsFields form={form} original={original} menu={menu} />}
        </FormSection>
      )}
      {goods && !measure && (
        <TierFields
          tiers={goods.tiers}
          unit={goods.unit}
          error={errors.goods?.tiers?.message}
          onChange={(tiers) =>
            form.setValue('goods.tiers', tiers, {
              shouldDirty: true,
              shouldValidate: !!errors.goods?.tiers,
            })
          }
        />
      )}
      {goods && !measure && !goods.service && !goods.packOf && (
        <WarrantyField
          months={goods.warrantyMonths}
          trade={tenant.trade}
          onChange={(months) =>
            form.setValue('goods.warrantyMonths', months, { shouldDirty: true })
          }
        />
      )}
      {!goods && menu.optionGroups.length > 0 && (
        <FormSection title="Tùy chọn đi kèm">
          <Controller
            control={form.control}
            name="optionGroupIds"
            render={({ field }) => (
              <CheckGrid
                legend="Tùy chọn đi kèm"
                legendHidden
                options={menu.optionGroups.map((g) => ({ value: g.id, label: g.name }))}
                values={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </FormSection>
      )}
      {historyShown && <PriceHistory itemId={id} onClose={() => setHistoryShown(false)} />}
    </EditorSheet>
  )
}

/** Đơn vị và quy đổi chỉ đặt lúc tạo, vì sổ kho tính theo chúng. */
function GoodsFields(props: {
  form: UseFormReturn<Values>
  original: ItemView | null
  menu: Menu
}) {
  const { form, original, menu } = props
  const errors = form.formState.errors.goods
  const locked = !!original?.goods
  const packOf = form.watch('goods.packOf')
  const service = form.watch('goods.service')
  const measure = form.watch('measure')
  const singles =
    service || measure
      ? []
      : menu.items.filter(
          (i) => i.goods && !i.goods.pack && !i.goods.service && i.id !== original?.id,
        )
  const single = singles.find((i) => i.id === packOf)
  return (
    <>
      <div className={`grid items-start gap-3 ${measure ? '' : 'grid-cols-[minmax(0,1fr)_7rem]'}`}>
        <LabeledField
          label="Mã vạch"
          error={errors?.codes?.message}
          hint={measure === 'KILOGRAM' ? 'Dùng tem cân: 7 số đầu của tem.' : undefined}
        >
          {(c) => (
            <Controller
              control={form.control}
              name="goods.codes"
              render={({ field }) => (
                <BarcodeInput {...c} {...field} placeholder="Quét hoặc gõ" taken={codesIn(menu)} />
              )}
            />
          )}
        </LabeledField>
        {!measure && (
          <LabeledField label="Đơn vị" required error={errors?.unit?.message}>
            {(c) => (
              <Controller
                control={form.control}
                name="goods.unit"
                render={({ field }) => (
                  <SuggestInput
                    placeholder={service ? 'Lần, giờ…' : 'Lon, chai, gói…'}
                    {...c}
                    {...field}
                    suggestions={service ? SERVICE_UNITS : UNITS}
                    disabled={locked}
                  />
                )}
              />
            )}
          </LabeledField>
        )}
      </div>
      {locked
        ? single && (
            <p className="text-muted-foreground">
              Bán một {original?.goods?.unit} trừ {original?.goods?.pack?.size} {single.goods?.unit}{' '}
              {single.name}.
            </p>
          )
        : singles.length > 0 && (
            <LabeledField label="Là thùng, lốc của">
              {(c) => (
                <Controller
                  control={form.control}
                  name="goods.packOf"
                  render={({ field }) => (
                    <PickOne
                      {...c}
                      {...field}
                      options={[
                        { value: '', label: 'Không phải, bán lẻ từng cái' },
                        ...singles.map((i) => ({ value: i.id, label: i.name, group: 'Hàng gốc' })),
                      ]}
                    />
                  )}
                />
              )}
            </LabeledField>
          )}
      {!locked && single && (
        <LabeledField
          label={`Có bao nhiêu ${single.goods?.unit ?? ''}`}
          error={errors?.packSize?.message}
        >
          {(c) => (
            <UnitInput
              placeholder="24"
              {...c}
              unit={single.goods?.unit ?? ''}
              {...form.register('goods.packSize', { valueAsNumber: true })}
            />
          )}
        </LabeledField>
      )}
    </>
  )
}
