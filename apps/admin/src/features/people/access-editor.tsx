import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  changeMemberAccess,
  deleteMemberPhoto,
  type Issued,
  inviteMember,
  type Member,
  MemberRole,
  putMemberPhoto,
  putMemberProfile,
  renameMember,
  type ShopRoleView,
  type StoreView,
  useListShopRoles,
} from '@/api/generated/api'
import { CheckGrid } from '@/components/check-grid'
import { EditorSheet } from '@/components/editor-sheet'
import { FormSection } from '@/components/form-section'
import { LabeledField } from '@/components/labeled-field'
import { useStaffPhoto } from '@/components/person'
import { PhotoField, usePickedPhoto } from '@/components/photo-field'
import { PickOne } from '@/components/pick-one'
import { Problem } from '@/components/problem'
import { TextField } from '@/components/text-field'
import { Input } from '@/components/ui/input'
import { showServerError } from '@/lib/form'
import { dayText, line, orNull, parseDay, phoneText, showDay } from '@/lib/profile'
import { say, sayFor } from '@/lib/wording'
import { assignableRoles, ROLE_NAMES, useTenant } from '@/session/tenant'
import { InvitationDialog } from './owner-invitation'
import { describeRole } from './shop-roles'

const ROLE_HINTS: Record<MemberRole, string> = {
  get OWNER() {
    return say('Toàn quyền với mọi cửa hàng, kể cả mời thêm chủ quán.')
  },
  get MANAGER() {
    return say('Duyệt hủy món, hoàn tiền; quản lý nhân viên và giá ở cửa hàng được giao.')
  },
  get CASHIER() {
    return sayFor(
      'Bán tại bàn, thu tiền, giữ ca, báo hết món.',
      'Bán ở quầy, thu tiền, giữ ca, báo hết hàng.',
    )
  },
  get WAITER() {
    return say('Mở bàn, gọi món, xin hủy món. Không thu tiền.')
  },
  get KITCHEN() {
    return say('Nhận và nấu món, báo hết món, xuất hàng hỏng.')
  },
  WAREHOUSE: 'Nhập, xuất, kiểm kê. Không thấy số tồn trên sổ.',
  DRIVER: 'Chỉ thấy đơn giao cho mình. Thu tiền khách rồi nộp lại thu ngân.',
}

const schema = z
  .object({
    name: z.string().max(100, 'Tên dài quá 100 ký tự'),
    email: z.email('Email chưa đúng'),
    // Vai trò có sẵn, hoặc mã của một vai trò riêng.
    role: z.string(),
    storeIds: z.array(z.string()),
    phone: phoneText,
    startedOn: dayText,
    note: line(500),
  })
  .refine((v) => v.role === 'OWNER' || v.storeIds.length > 0, {
    path: ['storeIds'],
    get message() {
      return say('Chọn ít nhất một cửa hàng')
    },
  })

type Props = { member: Member | null; stores: StoreView[]; onClose: () => void }

/** Mời người mới, hoặc sửa tên, vai trò và cửa hàng của người đang làm. */
export function AccessEditor({ member, stores, onClose }: Props) {
  const tenant = useTenant()
  const isShop = tenant.kind === 'SHOP'
  const queries = useQueryClient()
  const [problem, setProblem] = useState<string | null>(null)
  const [sent, setSent] = useState<{ email: string; issued: Issued } | null>(null)
  const photo = usePickedPhoto()
  const [photoId, setPhotoId] = useState(member?.photoId ?? null)
  const seen = useStaffPhoto(member && photoId ? { userId: member.userId, photoId } : undefined)
  const photoChanged = !!photo.picked || photoId !== (member?.photoId ?? null)
  const form = useForm({
    mode: 'onTouched',
    resolver: zodResolver(schema),
    defaultValues: {
      name: member?.name ?? '',
      email: member?.email ?? '',
      role: member?.shopRoleId ?? member?.role ?? (tenant.kind === 'PARTNER' ? 'OWNER' : 'CASHIER'),
      storeIds: member?.storeIds ?? (stores.length === 1 ? stores.map((s) => s.id) : []),
      phone: member?.profile.phone ?? '',
      startedOn: showDay(member?.profile.startedOn),
      note: member?.profile.note ?? '',
    },
  })
  const { errors, isDirty, isSubmitting, dirtyFields } = form.formState
  const role = form.watch('role')
  const own = useListShopRoles({ query: { enabled: isShop } })
  const mayGive = (r: ShopRoleView) =>
    r.active && r.roles.every((job) => assignableRoles(tenant).includes(job))
  const chosen = own.data?.find((r) => r.id === role)
  const hintOf = (value: string) => ROLE_HINTS[value as MemberRole]
  const label = chosen?.name ?? ROLE_NAMES[role as MemberRole] ?? 'vai trò riêng'

  const submit = form.handleSubmit(async ({ email, name, role: job, storeIds, ...contact }) => {
    setProblem(null)
    const given = own.data?.find((r) => r.id === job)
    const plain = Object.values(MemberRole).find((r) => r === job)
    const base = given?.roles[0] ?? plain
    if (!base) return setProblem('Chưa tải được vai trò này, hãy thử lại')
    const access = {
      role: base,
      shopRoleId: given?.id ?? null,
      storeIds: base === 'OWNER' ? [] : storeIds,
    }
    try {
      if (member) {
        // Các lệnh đều gửi lại được, nên lỗi giữa chừng thì bấm lại là xong.
        if (name.trim() !== (member.name ?? '')) await renameMember(member.userId, { name })
        if (photo.picked) await putMemberPhoto(member.userId, photo.picked.jpeg)
        else if (photoChanged) await deleteMemberPhoto(member.userId)
        if (dirtyFields.phone || dirtyFields.startedOn || dirtyFields.note)
          await putMemberProfile(member.userId, {
            phone: orNull(contact.phone),
            startedOn: parseDay(contact.startedOn),
            note: orNull(contact.note),
          })
        await changeMemberAccess(member.userId, access)
        await queries.invalidateQueries()
        onClose()
      } else {
        setSent({ email, issued: await inviteMember({ email, name, ...access }) })
        void queries.invalidateQueries()
      }
    } catch (error) {
      setProblem(showServerError(form, error))
    }
  })

  if (sent) return <InvitationDialog {...sent} onClose={onClose} />
  return (
    <EditorSheet
      title={member ? 'Sửa nhân viên' : 'Mời nhân viên'}
      {...(member && { description: member.email })}
      submitLabel={
        !member
          ? 'Tạo lời mời'
          : role === (member.shopRoleId ?? member.role)
            ? 'Lưu'
            : `Đổi thành ${label}`
      }
      dirty={isDirty || photoChanged}
      saving={isSubmitting}
      onSubmit={submit}
      onClose={onClose}
      notice={problem && <Problem>{problem}</Problem>}
      {...(member && {
        aside: (
          <FormSection>
            <PhotoField
              photo={photo}
              photoId={null}
              whole
              {...(seen && { current: seen })}
              onRemove={() => setPhotoId(null)}
            />
            <p className="text-muted-foreground text-xs">
              Hỏi người này trước. Chỉ người quản lý họ xem được.
            </p>
          </FormSection>
        ),
      })}
    >
      <FormSection>
        <LabeledField
          label={isShop ? say('Tên ở quán') : 'Tên'}
          hint={`${isShop ? 'Hiện ở ca, phiếu duyệt, cảnh báo. ' : ''}Bỏ trống thì hiện theo email.`}
          error={errors.name?.message}
        >
          {(control) => (
            <Input
              placeholder="Nguyễn Thị Lan"
              {...control}
              autoComplete="off"
              {...form.register('name')}
            />
          )}
        </LabeledField>
        {!member && (
          <LabeledField
            label="Email"
            required
            hint="Người này sẽ đăng nhập bằng chính email đó."
            error={errors.email?.message}
          >
            {(control) => (
              <Input
                placeholder="lan@gmail.com"
                {...control}
                type="email"
                autoComplete="off"
                {...form.register('email')}
              />
            )}
          </LabeledField>
        )}
      </FormSection>
      {isShop && (
        <FormSection>
          <LabeledField
            label="Vai trò"
            required
            hint={chosen ? describeRole(chosen) : hintOf(role)}
            error={errors.role?.message}
          >
            {(control) => (
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <PickOne
                    {...control}
                    {...field}
                    // Vai trò đang giữ luôn có mặt, kể cả khi ngành này không còn dùng.
                    options={[
                      ...(own.data ?? [])
                        .filter((r) => mayGive(r) || r.id === member?.shopRoleId)
                        .map((r) => ({
                          value: r.id,
                          label: r.name,
                          detail: describeRole(r),
                        })),
                      ...[
                        ...new Set([
                          ...assignableRoles(tenant),
                          ...(member && !member.shopRoleId ? [member.role] : []),
                        ]),
                      ].map((r) => ({
                        value: r,
                        label: ROLE_NAMES[r],
                        detail: ROLE_HINTS[r],
                      })),
                    ]}
                  />
                )}
              />
            )}
          </LabeledField>
          {role !== 'OWNER' && (
            <Controller
              control={form.control}
              name="storeIds"
              render={({ field }) => (
                <CheckGrid
                  legend={say('Làm ở cửa hàng')}
                  options={stores.map((s) => ({ value: s.id, label: s.name }))}
                  values={field.value}
                  onChange={field.onChange}
                  error={errors.storeIds?.message}
                />
              )}
            />
          )}
        </FormSection>
      )}
      {member && (
        <FormSection title="Liên hệ">
          <TextField
            form={form}
            name="phone"
            label="Số điện thoại"
            type="tel"
            placeholder="0901 234 567"
          />
          <TextField
            form={form}
            name="startedOn"
            label="Ngày vào làm"
            placeholder="05/01/2026"
            maxLength={10}
          />
          <TextField
            form={form}
            name="note"
            label="Ghi chú"
            hint="Chỉ người quản lý họ xem được. Mất khi ngừng quyền, cùng số điện thoại."
            placeholder="Làm được ca tối, thứ Bảy"
            rows={2}
            maxLength={500}
          />
        </FormSection>
      )}
    </EditorSheet>
  )
}
