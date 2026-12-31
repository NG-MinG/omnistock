import { ApiError } from '@/api/http'

const LONGEST = 1600

/** Mọi kiểu ảnh trình duyệt đọc được đều thành JPEG đúng chiều, vừa cỡ, không còn vị trí chụp. */
export async function toJpeg(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new ApiError(0, 'PHOTO_UNREADABLE', 'Không đọc được ảnh này. Chọn ảnh JPG hoặc PNG.')
  })
  const scale = Math.min(1, LONGEST / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const draw = canvas.getContext('2d')
  if (draw) {
    // PNG trong suốt mà không lót nền thì thành nền đen.
    draw.fillStyle = '#fff'
    draw.fillRect(0, 0, canvas.width, canvas.height)
    draw.drawImage(image, 0, 0, canvas.width, canvas.height)
  }
  image.close()
  const jpeg = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  if (!jpeg) throw new ApiError(0, 'PHOTO_UNREADABLE', 'Không đổi được ảnh này. Chọn ảnh khác.')
  return jpeg
}

/** CSP chỉ cho ảnh từ cùng tên miền và `data:`, nên xem trước không dùng `blob:`. */
export const toDataUrl = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader()
    reader.onload = () => done(String(reader.result))
    reader.onerror = () => fail(reader.error)
    reader.readAsDataURL(blob)
  })
