import { useState } from 'react'
import { putReasons, type ShopReasonsUsedFor, useListReasons } from '@/api/generated/api'
import { ActionDialog } from '@/components/action-dialog'
import { type Tag, TagsInput } from '@/components/tags-input'
import { say, sayFor } from '@/lib/wording'
import { Opener } from './setting-row'

const MOST = 6
const LONGEST = 40

type Use = { label: string; hint?: string; ideas: string[] }
const USES: Record<ShopReasonsUsedFor, Use> = {
  CANCEL: {
    get label() {
      return say('Hủy món')
    },
    get ideas() {
      return [sayFor('Khách về sớm', 'Khách để lại'), sayFor('Đổ khi bưng', 'Quét nhầm mã')]
    },
  },
  DISCOUNT: { label: 'Giảm giá', ideas: ['Sinh nhật', 'Khách đoàn', 'Đối tác'] },
  RETURN: { label: 'Trả hàng', ideas: ['Rách bao bì', 'Thiếu phụ kiện'] },
  STOCK_ISSUE: {
    label: 'Xuất kho',
    hint: 'Luôn tính là hao hụt.',
    ideas: ['Nấu thử', 'Mời khách'],
  },
  SPENDING: { label: 'Chi tiền từ két', ideas: ['Mua đá', 'Tiền giữ xe', 'Đổi bình gas'] },
}

export const reasonLabels = () => Object.values(USES).map((u) => u.label)

/** Lý do quán tự thêm, dùng chung mọi cửa hàng. Quy tắc: docs/specs/TEN-10. */
export function Reasons({ mayEdit }: { mayEdit: boolean }) {
  const reasons = useListReasons()
  const [editing, setEditing] = useState<ShopReasonsUsedFor>()
  const labelsOf = (use: ShopReasonsUsedFor) =>
    reasons.data?.find((r) => r.usedFor === use)?.labels ?? []
  return (
    <>
      {(Object.keys(USES) as ShopReasonsUsedFor[]).map((use) => (
        <Opener
          key={use}
          label={USES[use].label}
          hint={labelsOf(use).join(', ')}
          value={reasons.data && (labelsOf(use).length || 'Chưa thêm')}
          onOpen={mayEdit && reasons.data ? () => setEditing(use) : undefined}
        />
      ))}
      {editing && (
        <ReasonsDialog
          use={editing}
          labels={labelsOf(editing)}
          onClose={() => setEditing(undefined)}
        />
      )}
    </>
  )
}

function ReasonsDialog(props: { use: ShopReasonsUsedFor; labels: string[]; onClose: () => void }) {
  const { label, hint, ideas } = USES[props.use]
  const [tags, setTags] = useState<Tag[]>(() =>
    props.labels.map((text) => ({ id: crypto.randomUUID(), text })),
  )
  return (
    <ActionDialog
      title={`Lý do ${label.toLowerCase()}`}
      description={`Hiện cạnh các lý do có sẵn. ${hint ?? 'Đừng ghi tên người.'}`}
      submitLabel="Lưu lý do"
      onClose={props.onClose}
      onSubmit={async () => {
        const labels = tags.map((t) => t.text.trim()).filter(Boolean)
        if (labels.length > MOST) return `Nhiều nhất ${MOST} lý do, hãy bỏ bớt`
        const long = labels.find((l) => l.length > LONGEST)
        if (long) return `"${long}" dài quá ${LONGEST} ký tự`
        if (new Set(labels.map((l) => l.toLowerCase())).size < labels.length) {
          return 'Có hai lý do trùng nhau'
        }
        await putReasons(props.use, { labels })
        return undefined
      }}
    >
      <TagsInput
        label="Lý do"
        tags={tags}
        onChange={setTags}
        maxLength={LONGEST}
        suggestions={ideas}
        placeholder={tags.length === 0 ? `Ví dụ: ${ideas[0]}` : 'Thêm lý do'}
      />
    </ActionDialog>
  )
}
