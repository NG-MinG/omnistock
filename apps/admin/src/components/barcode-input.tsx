import { ScanBarcode, WandSparkles } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Tip } from '@/components/tip'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { internalCode, splitCodes } from '@/lib/barcode'

type Props = Omit<ComponentProps<typeof InputGroupInput>, 'value' | 'onChange' | 'type'> & {
  value: string
  onChange: (text: string) => void
  /** Tên hàng, để nút tạo mã đọc được là của ai. */
  of?: string
  taken: ReadonlySet<string>
}

/** Gõ hoặc quét; nhiều mã thì cách nhau bằng dấu cách. Chưa có mã thì tạo một mã nội bộ. */
export function BarcodeInput({ value, onChange, of, taken, ...props }: Props) {
  return (
    <InputGroup>
      <InputGroupAddon aria-hidden>
        <ScanBarcode />
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        className="tabular-nums"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          // Máy quét luôn kết thúc bằng Enter; để nguyên thì cả phiếu bị gửi đi.
          if (e.key !== 'Enter') return
          e.preventDefault()
          if (value.trim()) onChange(`${splitCodes(value).join(' ')} `)
        }}
      />
      {!value.trim() && (
        <InputGroupAddon align="inline-end">
          <Tip label="Tạo mã nội bộ">
            <InputGroupButton
              size="icon-sm"
              aria-label={of ? `Tạo mã cho ${of}` : 'Tạo mã nội bộ'}
              onClick={() => onChange(internalCode(taken))}
            >
              <WandSparkles aria-hidden />
            </InputGroupButton>
          </Tip>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
