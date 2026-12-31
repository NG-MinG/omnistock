import { Camera, ImagePlus, X } from 'lucide-react'
import { useId, useState } from 'react'
import { postPhoto } from '@/api/generated/api'
import { photoUrl } from '@/components/food-tile'
import { Button } from '@/components/ui/button'
import { errorText } from '@/lib/form'
import { toDataUrl, toJpeg } from '@/lib/photo'
import { samplePhoto } from '@/lib/sample-photo'
import { useTenant } from '@/session/tenant'

type Picked = { jpeg: Blob; preview: string }

/** Ảnh vừa chọn nằm ngoài form, nên người khác sửa trước rồi tải lại bản mới cũng không mất. */
export function usePickedPhoto(send: (jpeg: Blob) => Promise<{ id: string }> = postPhoto) {
  const [picked, setPicked] = useState<Picked | null>(null)
  return {
    picked,
    setPicked,
    /** Tải ảnh vừa chọn lên rồi trả mã; cùng một ảnh luôn ra cùng mã nên bấm lại không sao. */
    upload: async (current: string | null) => (picked ? (await send(picked.jpeg)).id : current),
  }
}

type Props = {
  photo: ReturnType<typeof usePickedPhoto>
  photoId: string | null
  onRemove: () => void
  /** Ảnh làm bằng chứng: điện thoại mở thẳng máy ảnh, không cho lấy ảnh cũ. */
  takeNow?: boolean
  /** Hiện trọn ảnh trên nền trắng thay vì lấp đầy khung, dùng cho logo. */
  whole?: boolean
  /** Ảnh đang có, khi không nằm ở đường công khai. */
  current?: string
  /** Tên mặt hàng đang nhập: chưa có ảnh thì gợi ý ảnh mẫu hợp với tên. */
  name?: string
}

export function PhotoField({ photo, photoId, onRemove, takeNow, whole, name, current }: Props) {
  const tenant = useTenant()
  const id = useId()
  const [problem, setProblem] = useState<string>()
  const { picked, setPicked } = photo
  const src = picked?.preview ?? current ?? (photoId ? photoUrl(tenant.id, photoId) : undefined)

  const sample = !src && name ? samplePhoto(name) : null

  const Icon = takeNow ? Camera : ImagePlus

  async function takeSample(url: string) {
    setProblem(undefined)
    try {
      const jpeg = await toJpeg(await (await fetch(url)).blob())
      setPicked({ jpeg, preview: await toDataUrl(jpeg) })
    } catch {
      setProblem('Chưa lấy được ảnh mẫu. Kiểm tra mạng rồi thử lại.')
    }
  }

  async function choose(file: File | undefined) {
    if (!file) return
    setProblem(undefined)
    try {
      const jpeg = await toJpeg(file)
      setPicked({ jpeg, preview: await toDataUrl(jpeg) })
    } catch (error) {
      setProblem(errorText(error))
    }
  }

  return (
    <div className="grid gap-1.5">
      <div className="relative">
        <label
          htmlFor={id}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            if (!takeNow) void choose(e.dataTransfer.files[0])
          }}
          className="group relative grid h-36 cursor-pointer place-items-center overflow-hidden rounded-lg border border-input border-dashed bg-card font-normal transition-colors hover:border-primary hover:bg-accent has-[img]:border-border has-[img]:border-solid has-focus-visible:ring-3 has-focus-visible:ring-ring"
        >
          <input
            id={id}
            type="file"
            accept="image/*"
            {...(takeNow && { capture: 'environment' })}
            className="sr-only"
            aria-describedby={problem ? `${id}-loi` : undefined}
            onChange={(e) => {
              void choose(e.target.files?.[0])
              e.target.value = '' // chọn lại đúng tệp vừa bỏ vẫn phải chạy
            }}
          />
          {src ? (
            <>
              <img
                src={src}
                alt=""
                className={`absolute inset-0 size-full ${whole ? 'bg-white object-contain p-3' : 'object-cover'}`}
              />
              <span className="absolute bottom-2 left-2 flex h-8 items-center gap-1.5 rounded-md bg-card px-2.5 text-sm shadow-sm">
                <Icon aria-hidden className="size-4" />
                {takeNow ? 'Chụp lại' : 'Đổi ảnh'}
              </span>
            </>
          ) : sample ? (
            <>
              <img src={sample.large} alt="" className="absolute inset-0 size-full object-cover" />
              <span className="absolute top-2 left-2 rounded-md bg-card px-2 py-1 text-xs shadow-sm">
                Ảnh mẫu, khách chưa thấy
              </span>
              <span className="absolute bottom-2 left-2 flex h-8 items-center gap-1.5 rounded-md bg-card px-2.5 text-sm shadow-sm">
                <Icon aria-hidden className="size-4" />
                Thêm ảnh
              </span>
            </>
          ) : (
            <span className="grid justify-items-center gap-2 text-primary">
              <Icon aria-hidden className="size-7" />
              {takeNow ? 'Chụp ảnh hàng' : 'Thêm ảnh'}
            </span>
          )}
        </label>
        {src && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-2 bottom-2 h-8 rounded-md bg-card font-normal shadow-sm"
            onClick={() => {
              setPicked(null)
              // Bỏ ảnh vừa chọn thì về ảnh đang có; bỏ lần nữa mới là gỡ hẳn.
              if (!picked) onRemove()
            }}
          >
            <X aria-hidden />
            Bỏ ảnh
          </Button>
        )}
        {sample && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="absolute right-2 bottom-2 h-8 rounded-md bg-card font-normal shadow-sm"
            onClick={() => void takeSample(sample.large)}
          >
            Dùng ảnh mẫu
          </Button>
        )}
      </div>
      {problem && (
        <p id={`${id}-loi`} role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
