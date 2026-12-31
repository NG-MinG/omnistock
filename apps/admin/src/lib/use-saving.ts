import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { errorText } from './form'

/** Gửi một phiếu: chặn bấm đúp, giữ chữ khi hỏng, tải lại số liệu. `work` trả một câu nếu nhập sai. */
export function useSaving(work: () => Promise<string | undefined>) {
  const queries = useQueryClient()
  const running = useRef(false)
  const [saving, setSaving] = useState(false)
  const [problem, setProblem] = useState<string>()
  async function submit(e: { preventDefault: () => void }) {
    e.preventDefault()
    if (running.current) return
    running.current = true
    setSaving(true)
    setProblem(undefined)
    try {
      setProblem(await work())
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      running.current = false
      setSaving(false)
      void queries.invalidateQueries()
    }
  }
  return { saving, problem, submit }
}
