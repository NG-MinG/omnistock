import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/api/http'

const isTemporary = (error: unknown) =>
  error instanceof ApiError && (error.status === 0 || error.status >= 500)

export const newQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      // Mặc định thư viện giữ lệnh lại chờ có mạng: trang quay mãi, còn đơn thì tự gửi đi lúc không ai ngờ.
      mutations: { networkMode: 'always' },
      queries: {
        networkMode: 'always',
        retry: (count, error) => count < 2 && isTemporary(error),
        staleTime: 15_000,
      },
    },
  })
