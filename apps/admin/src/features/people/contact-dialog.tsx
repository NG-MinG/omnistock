import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { putContact, type TenantContact, useGetContact } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { LoadError, LoadingPage } from '@/components/page-states'
import { TextField } from '@/components/text-field'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { line, orNull, phoneText } from '@/lib/profile'
import { useTenant } from '@/session/tenant'

export const contactSchema = z.object({ person: line(100), phone: phoneText, address: line() })
export type ContactValues = z.infer<typeof contactSchema>
export const toContact = (typed: ContactValues): TenantContact => ({
  person: orNull(typed.person),
  phone: orNull(typed.phone),
  address: orNull(typed.address),
})

/** Gọi ai ở cửa hàng hay đại lý này. Nói rõ ai thấy trước khi lưu. */
export function ContactDialog({ onClose }: { onClose: () => void }) {
  // Không giữ bản cũ sau khi đóng: phiếu dựng một lần từ dữ liệu, mở lại phải đọc mới.
  const contact = useGetContact({ query: { gcTime: 0 } })
  if (contact.data) return <Editor contact={contact.data} onClose={onClose} />
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Người liên hệ</DialogTitle>
        </DialogHeader>
        {contact.isError ? (
          <LoadError error={contact.error} retry={() => void contact.refetch()} />
        ) : (
          <LoadingPage shape="rows" />
        )}
      </DialogContent>
    </Dialog>
  )
}

function Editor({ contact, onClose }: { contact: TenantContact; onClose: () => void }) {
  const tenant = useTenant()
  const form = useForm<ContactValues>({
    mode: 'onTouched',
    resolver: zodResolver(contactSchema),
    defaultValues: {
      person: contact.person ?? '',
      phone: contact.phone ?? '',
      address: contact.address ?? '',
    },
  })
  return (
    <ActionDialog
      title="Người liên hệ"
      description={`${tenant.partnerName ? `${tenant.partnerName} và Omnistock` : 'Omnistock'} thấy để gọi khi cần. Khách không thấy.`}
      submitLabel="Lưu liên hệ"
      onClose={onClose}
      onSubmit={async () => {
        if (!(await form.trigger(undefined, { shouldFocus: true }))) return 'Xem lại ô báo lỗi'
        await putContact(toContact(form.getValues()))
        return undefined
      }}
    >
      <ContactFields form={form} />
    </ActionDialog>
  )
}

function ContactFields({ form }: { form: ReturnType<typeof useForm<ContactValues>> }) {
  return (
    <>
      <TextField form={form} name="person" label="Người liên hệ" placeholder="Bà Lan" />
      <TextField
        form={form}
        name="phone"
        label="Số điện thoại"
        type="tel"
        placeholder="0901 234 567"
      />
      <TextField
        form={form}
        name="address"
        label="Địa chỉ"
        placeholder="12 Nguyễn Trãi, Quận 1, TP.HCM"
      />
    </>
  )
}
