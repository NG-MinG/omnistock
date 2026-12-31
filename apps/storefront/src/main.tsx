import './app.css'
import { ApiError } from '@omnistock/shared/request'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Store } from 'lucide-react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { configureHttp } from '@/api/http'
import { Notice } from '@/components/notice'
import { InvoicePage } from '@/features/invoice/invoice-page'
import { ShopPage } from '@/features/shop/shop-page'
import { readShopLink, readVisit, safeStorage } from '@/visit'

const container = document.getElementById('root')
if (!container) throw new Error('Thiếu #root')

const visit = readVisit(location.hash, safeStorage())
const link = readShopLink(location.hash)
if (visit) configureHttp(visit)
// Quét mã khác khi trang còn mở chỉ đổi phần sau dấu #, trình duyệt không tự tải lại.
addEventListener('hashchange', () => location.reload())

const isTemporary = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500)
const queries = new QueryClient({
  defaultOptions: { queries: { retry: (count, error) => count < 2 && isTemporary(error) } },
})

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queries}>
      {visit?.place === 'shop' && <ShopPage visitKey={visit.key} link={link} />}
      {visit?.place === 'bill' && <InvoicePage />}
      {!visit && (
        <Notice icon={Store} title="Mở đường dẫn của cửa hàng để đặt hàng">
          Hỏi cửa hàng đường dẫn hoặc mã QR của trang đặt hàng.
        </Notice>
      )}
    </QueryClientProvider>
  </StrictMode>,
)
