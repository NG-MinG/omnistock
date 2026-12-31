import { useQueryClient } from '@tanstack/react-query'
import { Wifi, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useListMyTenants } from '@/api/generated/api'
import { Notice } from '@/components/notice'
import { Button } from '@/components/ui/button'
import { useDownSince } from '@/lib/connection'
import { formatTime } from '@/lib/format'

const RETRY = 5_000
const GOOD_NEWS = 3_000
const STUCK = 'sticky top-0 z-30 md:top-(--bar)'

/** Dải báo dưới thanh trên: còn mất kết nối thì tự thử lại, thông lại thì tải mới mọi số liệu. */
export function ConnectionBar() {
  const queries = useQueryClient()
  // Câu hỏi nhẹ nhất mà vai trò nào cũng hỏi được.
  const { refetch: ask, isFetching: asking } = useListMyTenants({ query: { enabled: false } })
  const since = useDownSince()
  const [back, setBack] = useState(false)

  useEffect(() => {
    if (since === null) return
    setBack(false)
    const timer = setInterval(() => void ask(), RETRY)
    const online = () => void ask()
    addEventListener('online', online)
    return () => {
      // Chạy đúng lúc hết mất kết nối.
      clearInterval(timer)
      removeEventListener('online', online)
      setBack(true)
      void queries.invalidateQueries()
    }
  }, [since, ask, queries])
  useEffect(() => {
    if (!back) return
    const timer = setTimeout(() => setBack(false), GOOD_NEWS)
    return () => clearTimeout(timer)
  }, [back])

  if (since !== null) {
    return (
      <Notice
        frame
        icon={WifiOff}
        role="status"
        className={STUCK}
        action={
          <Button
            variant="secondary"
            size="sm"
            className="shrink-0 bg-card"
            disabled={asking}
            onClick={() => void ask()}
          >
            {asking ? 'Đang thử…' : 'Thử lại'}
          </Button>
        }
      >
        <span className="font-medium">
          Mất kết nối từ {formatTime(new Date(since).toISOString())}.
        </span>{' '}
        Số liệu đang hiện có thể đã cũ.
      </Notice>
    )
  }
  if (!back) return null
  return (
    <Notice frame tone="good" icon={Wifi} role="status" className={STUCK}>
      Đã kết nối lại
    </Notice>
  )
}
