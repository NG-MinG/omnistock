import { type ReactNode, useState } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import { ApiError } from '@/api/http'
import { Problem } from '@/components/problem'
import { Button } from '@/components/ui/button'
import { showServerError } from './form'

type Versioned = { version?: number | null }

type Options<F extends FieldValues, V extends Versioned> = {
  form: UseFormReturn<F>
  /** Bản đang sửa; null khi tạo mới. */
  original: V | null
  toForm: (value: V) => F
  /** Trả về bản vừa lưu nếu còn ở lại màn để sửa tiếp: lần lưu sau tính từ phiên bản đó. */
  save: (values: F, version: number | null) => Promise<unknown>
  /** Tải bản mới nhất trên máy chủ. */
  reload: () => Promise<V | null>
  /** Nói ngắn gọn bản mới khác gì, để người dùng chọn. */
  describe: (latest: V) => ReactNode
  onSaved: () => Promise<void> | void
}

/** Lưu có kiểm phiên bản: người khác vừa sửa thì đưa ra hai lựa chọn, không tự ghi đè. */
export function useVersionedSave<F extends FieldValues, V extends Versioned>(o: Options<F, V>) {
  const [version, setVersion] = useState(o.original?.version ?? null)
  const [latest, setLatest] = useState<V | null>(null)
  const [problem, setProblem] = useState<string | null>(null)

  async function submit(values: F, from = version) {
    setProblem(null)
    setLatest(null)
    try {
      const saved = await o.save(values, from)
      if (saved && typeof saved === 'object' && 'version' in saved) {
        setVersion(typeof saved.version === 'number' ? saved.version : null)
      }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EDIT_CONFLICT') {
        const newest = await o.reload().catch(() => null)
        if (newest) setLatest(newest)
        else setProblem('Người khác vừa sửa mục này. Chưa tải được bản mới, hãy bấm lưu lại.')
      } else {
        setProblem(showServerError(o.form, error))
      }
      return
    }
    await o.onSaved()
  }

  const notice = latest ? (
    <Problem tone="attention">
      <p className="font-medium">Người khác vừa sửa mục này</p>
      <div className="flex flex-col gap-3">
        <div>Bản mới: {o.describe(latest)}</div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              o.form.reset(o.toForm(latest))
              setVersion(latest.version ?? null)
              setLatest(null)
            }}
          >
            Lấy bản mới
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const next = latest.version ?? null
              setVersion(next)
              void o.form.handleSubmit((values) => submit(values as unknown as F, next))()
            }}
          >
            Lưu bản của tôi
          </Button>
        </div>
      </div>
    </Problem>
  ) : problem ? (
    <Problem>{problem}</Problem>
  ) : null

  return { submit, notice }
}
