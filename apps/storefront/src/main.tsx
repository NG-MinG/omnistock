import './app.css'
import { ApiError } from '@omnistock/shared/request'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { QrCode } from 'lucide-react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { configureHttp } from '@/api/http'
import { Notice } from '@/components/notice'
import { InvoicePage } from '@/features/invoice/invoice-page'
import { OrderingPage } from '@/features/ordering/ordering-page'
import { ShopPage } from '@/features/shop/shop-page'
import { readVisit, safeStorage } from '@/visit'

const container = document.getElementById('root')
if (!container) throw new Error('Thiếu #root')

const visit = readVisit(location.hash, safeStorage())
if (visit) configureHttp(visit)
// Quét mã bàn khác khi trang còn mở chỉ đổi phần sau dấu #, trình duyệt không tự tải lại.
addEventListener('hashchange', () => location.reload())

const isTemporary = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500)
const queries = new QueryClient({
  defaultOptions: { queries: { retry: (count, error) => count < 2 && isTemporary(error) } },
})

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      {visit?.place === 'shop' && <ShopPage visitKey={visit.key} />}
      {visit?.place === 'table' && <OrderingPage visitKey={visit.key} />}
      {visit?.place === 'bill' && <InvoicePage />}
      {!visit && (
        <Notice icon={QrCode} title="Quét mã QR ở bàn để gọi món">
          Mở máy ảnh, đưa vào mã trên bàn. Cần giúp thì gọi nhân viên của quán.
        </Notice>
      )}
    </QueryClientProvider>
  </StrictMode>,
)
