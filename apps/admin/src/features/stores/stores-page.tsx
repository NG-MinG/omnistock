import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { ImagePlus, Pencil, Phone, Plus, Shapes, SlidersHorizontal, Store } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  getStore,
  putLogo,
  putStore,
  putTrade,
  type StoreView,
  useListStores,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { IconTile } from '@/components/icon-tile'
import { InfoHint } from '@/components/info-hint'
import { LabeledField } from '@/components/labeled-field'
import { MoreMenu } from '@/components/more-menu'
import { NOTICE_LINK, Notice } from '@/components/notice'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { ShopLogo } from '@/components/shop-logo'
import { TextField } from '@/components/text-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ContactDialog } from '@/features/people/contact-dialog'
import { type Line, lineName, TradeChoice, tradeOf } from '@/features/people/trade-choice'
import { CopySheet } from '@/features/settings/copy-sheet'
import { useVersionedSave } from '@/lib/versioned-save'
import { say, servesFood } from '@/lib/wording'
import { useReloadTenant, useTenant } from '@/session/tenant'
import { StoreSettings } from './store-settings'
import { WithOmnistock } from './with-omnistock'

export function StoresPage() {
  const tenant = useTenant()
  const isOwner = tenant.role === 'OWNER'
  const stores = useListStores()
  const navigate = useNavigate()
  const [editing, setEditing] = useState<StoreView | null>(null)
  const [created, setCreated] = useState<string>()
  const [copying, setCopying] = useState(false)
  const [changingLogo, setChangingLogo] = useState(false)
  const [changingTrade, setChangingTrade] = useState(false)
  const [changingContact, setChangingContact] = useState(false)
  if (stores.isPending) return <LoadingPage />
  if (!stores.data) return <LoadError error={stores.error} retry={() => void stores.refetch()} />
  const fresh = stores.data.find((s) => s.id === created)
  return (
    <>
      <PageHeader
        title={say('Cửa hàng')}
        {...(!isOwner && !tenant.supportUntil && { detail: say('Những cửa hàng bạn được giao.') })}
        action={
          isOwner && (
            <Button onClick={() => setEditing({ id: crypto.randomUUID(), name: '' })}>
              <Plus aria-hidden />
              {say('Thêm cửa hàng')}
            </Button>
          )
        }
      />
      {fresh && stores.data.length > 1 && (
        <Notice
          tone="good"
          role="status"
          action={
            <button type="button" className={NOTICE_LINK} onClick={() => setCopying(true)}>
              Chép thiết lập
            </button>
          }
        >
          {say('Cửa hàng mới đang theo mặc định. Chép từ cửa hàng khác cho nhanh.')}
        </Notice>
      )}
      <div className="flex items-center gap-4 border-b py-5">
        <ShopLogo tenant={tenant} className="size-16 rounded-lg text-2xl" />
        <div className="min-w-0 flex-1">
          <p className="display line-clamp-2 break-words text-lg">{tenant.name}</p>
          {isOwner && tenant.partnerName && (
            <p className="flex items-center gap-1 text-muted-foreground text-sm">
              <span className="line-clamp-2 min-w-0 break-words">Đại lý: {tenant.partnerName}</span>
              <InfoHint label="Đại lý thấy gì">
                {say(
                  'Đại lý chỉ thấy quán đã mở tới bước nào, ngày bán gần nhất, người liên hệ và tiền quán đóng cho Omnistock.',
                )}
              </InfoHint>
            </p>
          )}
          {isOwner && <p className="text-muted-foreground text-sm">Ngành: {lineName(tenant)}</p>}
        </div>
        {isOwner && (
          <MoreMenu
            items={[
              {
                label: tenant.logoId ? 'Đổi logo' : 'Thêm logo',
                icon: ImagePlus,
                onClick: () => setChangingLogo(true),
              },
              { label: 'Đổi ngành hàng', icon: Shapes, onClick: () => setChangingTrade(true) },
              { label: 'Người liên hệ', icon: Phone, onClick: () => setChangingContact(true) },
            ]}
          />
        )}
      </div>
      <ul className="rows border-b">
        {stores.data.map((store) => (
          <li key={store.id} className="pad flex items-center gap-3 py-2.5">
            <IconTile icon={Store} />
            <span className="min-w-0 flex-1 break-words">
              <span className="line-clamp-2 font-medium">{store.name}</span>
              {store.address && (
                <span className="line-clamp-2 text-muted-foreground text-sm">{store.address}</span>
              )}
              {store.phone && (
                <span className="block text-muted-foreground text-sm tabular-nums">
                  {store.phone}
                </span>
              )}
            </span>
            {tenant.supportUntil && <StoreSettings storeId={store.id} />}
            {isOwner && (
              <MoreMenu
                label={`Việc với ${store.name}`}
                items={[
                  { label: 'Sửa thông tin', icon: Pencil, onClick: () => setEditing(store) },
                  {
                    label: 'Thiết lập',
                    icon: SlidersHorizontal,
                    onClick: () =>
                      navigate({
                        to: '/shops/$tenantId/settings',
                        params: { tenantId: tenant.id },
                        search: stores.data.length > 1 ? { store: store.id } : {},
                      }),
                  },
                ]}
              />
            )}
          </li>
        ))}
      </ul>
      {isOwner && <WithOmnistock />}
      {changingTrade && <TradeDialog onClose={() => setChangingTrade(false)} />}
      {changingContact && <ContactDialog onClose={() => setChangingContact(false)} />}
      {changingLogo && <LogoDialog onClose={() => setChangingLogo(false)} />}
      {editing && (
        <StoreEditor
          store={editing}
          onClose={() => setEditing(null)}
          onCreated={() => setCreated(editing.id)}
        />
      )}
      {copying && fresh && (
        <CopySheet
          stores={stores.data}
          to={fresh.id}
          onClose={() => {
            setCopying(false)
            setCreated(undefined)
          }}
        />
      )}
    </>
  )
}

function TradeDialog({ onClose }: { onClose: () => void }) {
  const tenant = useTenant()
  const reload = useReloadTenant()
  const [line, setLine] = useState<Line | ''>(tenant.line ?? '')
  const trade = line ? tradeOf(line) : tenant.trade
  return (
    <ActionDialog
      title="Ngành hàng"
      description="Đổi câu chữ và các mục hiện sẵn. Dữ liệu giữ nguyên; bật thêm mục ở Thiết lập."
      submitLabel="Lưu ngành hàng"
      onClose={onClose}
      onSubmit={async () => {
        await putTrade({ trade, ...(line && { line }) })
        await reload()
        return undefined
      }}
    >
      <TradeChoice value={line} onChange={setLine} />
      {trade === 'RETAIL' && servesFood(tenant.trade) && (
        <p className="text-muted-foreground text-sm">
          Mục Bàn, Bếp sẽ ẩn. Đơn bàn cũ vẫn xem được ở Đơn hàng.
        </p>
      )}
    </ActionDialog>
  )
}

function LogoDialog({ onClose }: { onClose: () => void }) {
  const tenant = useTenant()
  const reload = useReloadTenant()
  const photo = usePickedPhoto()
  const [logoId, setLogoId] = useState(tenant.logoId ?? null)
  return (
    <ActionDialog
      title={say('Logo quán')}
      description={say('Khách thấy trên phiếu tạm tính và trang gọi món.')}
      submitLabel="Lưu logo"
      onClose={onClose}
      onSubmit={async () => {
        await putLogo({ photoId: await photo.upload(logoId) })
        await reload()
        return undefined
      }}
    >
      <PhotoField photo={photo} photoId={logoId} onRemove={() => setLogoId(null)} whole />
    </ActionDialog>
  )
}

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: () => say('Nhập tên cửa hàng') })
    .max(200, 'Tối đa 200 ký tự'),
  address: z.string().trim().max(200, 'Tối đa 200 ký tự'),
  phone: z
    .string()
    .trim()
    .regex(/^(?:[+(]?\d(?:[ .()-]{0,2}\d){7,14})?$/, 'Số điện thoại có 8 tới 15 chữ số'),
  receiptNote: z
    .string()
    .trim()
    .max(200, 'Tối đa 200 ký tự')
    .refine((text) => text.split('\n').length <= 4, 'Tối đa 4 dòng'),
})
type Values = z.infer<typeof schema>

const toForm = (store: StoreView): Values => ({
  name: store.name,
  address: store.address ?? '',
  phone: store.phone ?? '',
  receiptNote: store.receiptNote ?? '',
})

function StoreEditor({
  store,
  onClose,
  onCreated,
}: {
  store: StoreView
  onClose: () => void
  onCreated: () => void
}) {
  const queries = useQueryClient()
  const form = useForm<Values>({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: toForm(store),
  })
  const { errors, isDirty, isSubmitting } = form.formState
  const { submit, notice } = useVersionedSave<Values, StoreView>({
    form,
    original: store,
    toForm,
    save: ({ name, address, phone, receiptNote }, version) =>
      putStore(store.id, {
        name,
        address: address || null,
        phone: phone || null,
        receiptNote,
        version,
      }),
    reload: () => getStore(store.id),
    describe: (latest) =>
      [latest.name, latest.address, latest.phone, latest.receiptNote].filter(Boolean).join(' · '),
    onSaved: async () => {
      await queries.invalidateQueries()
      if (!store.name) onCreated()
      onClose()
    },
  })
  return (
    <EditorSheet
      title={store.name ? say('Thông tin cửa hàng') : say('Thêm cửa hàng')}
      submitLabel={say('Lưu cửa hàng')}
      dirty={isDirty}
      saving={isSubmitting}
      onSubmit={form.handleSubmit((values) => submit(values))}
      onClose={onClose}
      notice={notice}
    >
      <FormSection>
        <LabeledField
          label={say('Tên cửa hàng')}
          required
          hint="Ví dụ: Chi nhánh Nguyễn Trãi"
          error={errors.name?.message}
        >
          {(control) => (
            <Input
              placeholder="Chi nhánh 1"
              {...control}
              autoComplete="off"
              {...form.register('name')}
            />
          )}
        </LabeledField>
      </FormSection>
      <FormSection title="Khách sẽ thấy">
        <LabeledField label="Địa chỉ" error={errors.address?.message}>
          {(control) => (
            <Input
              placeholder="12 Nguyễn Trãi, Quận 1, TP.HCM"
              {...control}
              autoComplete="off"
              {...form.register('address')}
            />
          )}
        </LabeledField>
        <LabeledField label="Số điện thoại" error={errors.phone?.message}>
          {(control) => (
            <Input
              placeholder="0901 234 567"
              {...control}
              type="tel"
              autoComplete="off"
              {...form.register('phone')}
            />
          )}
        </LabeledField>
        <TextField
          form={form}
          name="receiptNote"
          label="Dòng cuối phiếu"
          hint="In dưới mỗi phiếu, tối đa 4 dòng."
          placeholder={'Wi-Fi: phobalan, mật khẩu 12345678\nMở cửa 6:00 tới 22:00'}
          rows={3}
          maxLength={200}
        />
      </FormSection>
    </EditorSheet>
  )
}
