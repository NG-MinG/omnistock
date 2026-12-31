import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Printer } from 'lucide-react'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import {
  putTableCode,
  type StoreView,
  type TableCode,
  useListTableCodes,
} from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { PageHeader } from '@/components/page-header'
import { LoadError, LoadingPage } from '@/components/page-states'
import { Section } from '@/components/section'
import { Button } from '@/components/ui/button'
import { readConfig } from '@/lib/config'
import { useAction } from '@/lib/use-action'
import { useTenant } from '@/session/tenant'
import { byArea } from './labels'
import { QrCode } from './qr-code'

type Ready = TableCode & { code: string }
const hasCode = (t: TableCode): t is Ready => Boolean(t.code)

type Props = { store: StoreView }

export function QrCodesPage({ store }: Props) {
  const tenant = useTenant()
  const navigate = useNavigate()
  const codes = useListTableCodes(store.id)
  const config = useQuery({ queryKey: ['config'], queryFn: readConfig, staleTime: Infinity })
  const { run, busy } = useAction()
  const [printing, setPrinting] = useState<Ready[]>([])
  const [replacing, setReplacing] = useState<Ready | null>(null)
  if (codes.isPending || config.isPending) return <LoadingPage shape="tiles" />
  if (!codes.data) return <LoadError error={codes.error} retry={() => void codes.refetch()} />
  if (!config.data) return <LoadError error={config.error} retry={() => void config.refetch()} />

  const { orderingUrl } = config.data
  const linkOf = (t: Ready) => `${orderingUrl}/#${t.code}`
  const ready = codes.data.filter(hasCode)
  const missing = codes.data.filter((t) => !hasCode(t))

  const create = () =>
    run('Chưa tạo hết mã', async () => {
      for (const t of missing) await putTableCode(store.id, t.tableId, {})
    })
  function print(tables: Ready[]) {
    flushSync(() => setPrinting(tables))
    window.print()
  }

  const toTables = () =>
    void navigate({
      to: '/shops/$tenantId/tables',
      params: { tenantId: tenant.id },
      search: { store: store.id, view: 'arrange' },
    })

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Mã QR gọi món"
          hint="Khách quét để xem thực đơn và gọi món. Lượt đầu của mỗi điện thoại chờ nhân viên xác nhận."
          between={[{ label: 'Sắp xếp bàn', onClick: toTables }]}
          back={{ label: 'Về sắp xếp bàn', onClick: toTables }}
          action={
            <>
              {missing.length > 0 && (
                <Button disabled={busy} onClick={create}>
                  Tạo {missing.length} mã
                </Button>
              )}
              {ready.length > 0 && (
                <Button
                  variant={missing.length > 0 ? 'secondary' : 'default'}
                  onClick={() => print(ready)}
                >
                  <Printer aria-hidden />
                  <span className={missing.length > 0 ? 'max-md:sr-only' : ''}>
                    In {ready.length} mã
                  </span>
                </Button>
              )}
            </>
          }
        />
        {codes.data.length === 0 && (
          <p className="py-8 text-muted-foreground">Chưa có bàn nào. Thêm bàn trước đã.</p>
        )}
        {byArea(codes.data).map(([area, list]) => (
          <Section key={area} title={area} count={list.length}>
            <ul className="grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {list.map((t) => (
                <li
                  key={t.tableId}
                  className="flex min-h-13 items-center justify-between gap-2 border-t py-1.5"
                >
                  <span className="min-w-0 break-words font-medium">
                    {t.name}
                    {!hasCode(t) && (
                      <span className="block font-normal text-muted-foreground text-xs">
                        chưa có mã
                      </span>
                    )}
                  </span>
                  {hasCode(t) && (
                    <span className="flex shrink-0 gap-1">
                      <Button variant="ghost" onClick={() => setReplacing(t)}>
                        Đổi mã<span className="sr-only"> {t.name}</span>
                      </Button>
                      <Button variant="secondary" onClick={() => print([t])}>
                        In<span className="sr-only"> mã {t.name}</span>
                      </Button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
      <ul className="hidden grid-cols-2 gap-6 text-black print:grid">
        {printing.map((t) => (
          <li
            key={t.tableId}
            className="grid break-inside-avoid justify-items-center gap-1 border border-black p-4 text-center"
          >
            <span className="break-words">
              {tenant.name}, {store.name}
            </span>
            <strong className="break-words font-medium text-2xl">{t.name}</strong>
            <span className="block w-[50mm]">
              <QrCode text={linkOf(t)} label={`Mã gọi món ${t.name}`} />
            </span>
            <span className="font-normal">Quét để xem thực đơn và gọi món</span>
            <span className="text-xs">
              Trang đúng: {new URL(orderingUrl).host}
              <br />
              Trang này không hỏi mật khẩu, mã OTP hay số thẻ
            </span>
          </li>
        ))}
      </ul>
      {replacing && (
        <ActionDialog
          title={`Đổi mã ${replacing.name}`}
          description="Dùng khi có người gọi món phá từ xa. Tờ QR đang dán ở bàn hỏng ngay, phải in tờ mới. Khách đang gọi bằng mã cũ cần quét lại."
          submitLabel={`Đổi mã ${replacing.name}`}
          onClose={() => setReplacing(null)}
          onSubmit={async () => {
            await putTableCode(store.id, replacing.tableId, { replaces: replacing.code })
            return undefined
          }}
        >
          {null}
        </ActionDialog>
      )}
    </>
  )
}
