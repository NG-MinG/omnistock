import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { toast } from '@/components/ui/toast'
import { errorText } from './form'

/**
 * Chạy một lệnh ghi bấm-là-làm. Xong hay hỏng đều tải lại số liệu, vì bị từ chối thường do người
 * khác vừa đổi. Bấm nhanh hai lần chỉ chạy một. Có `done` thì báo khi xong: dùng cho việc mà thứ vừa
 * bấm biến mất khỏi màn hình.
 */
export function useAction() {
  const queries = useQueryClient()
  const running = useRef(false)
  const [busy, setBusy] = useState(false)
  async function run(
    failure: string,
    work: () => Promise<unknown>,
    done?: string,
  ): Promise<boolean> {
    if (running.current) return false
    running.current = true
    setBusy(true)
    try {
      await work()
      if (done) toast.add({ type: 'success', title: done })
      return true
    } catch (error) {
      toast.add({ type: 'error', title: failure, description: errorText(error) })
      return false
    } finally {
      await queries.invalidateQueries()
      running.current = false
      setBusy(false)
    }
  }
  return { run, busy }
}
