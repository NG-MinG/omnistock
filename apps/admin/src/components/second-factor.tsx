import { Button } from '@/components/ui/button'
import { say } from '@/lib/wording'
import { confirmSecondFactor } from '@/session/session'

/** Hiện khi API đòi lớp thứ hai (TEN-1 AC8). returnTo: nơi quay về, mặc định là trang đang mở. */
export function SecondFactorNotice({ returnTo }: { returnTo?: string }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-muted-foreground">
        {say(
          'Chủ quán và người vận hành đăng nhập bằng mật khẩu kèm mã trên điện thoại. Có người biết mật khẩu của bạn thì họ vẫn không vào được quán.',
        )}
      </p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>Cài ứng dụng Google Authenticator hoặc Microsoft Authenticator trên điện thoại.</li>
        <li>Quét mã QR ở trang kế tiếp, rồi nhập 6 số ứng dụng đưa ra.</li>
        <li>Chép 12 mã dự phòng ra giấy và cất đi. Mất điện thoại thì cần tới chúng.</li>
      </ol>
      <Button size="lg" onClick={() => confirmSecondFactor(returnTo)}>
        Bật xác thực hai lớp
      </Button>
    </div>
  )
}
