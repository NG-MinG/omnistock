import type { Chapter } from '../script.ts'
import { by, say, words } from './talk.ts'

const at = by('guest', 'Khách ăn tại quán', 'phone')

export const GUEST: Chapter[] = [
  {
    id: 'kh-intro',
    title: 'Mở đầu',
    scenes: [
      words('guest', 'kh-mo-dau', 'Khách tự gọi món', [
        'Phim này dành cho khách ăn tại quán, và cho nhân viên muốn chỉ khách cách dùng.',
        'Khách không cần cài ứng dụng, không cần đăng ký. Chỉ cần máy ảnh của điện thoại.',
      ]),
    ],
  },
  {
    id: 'kh-bat-dau',
    title: 'Ngồi vào bàn',
    lead: say('Mỗi bàn có một mã QR riêng. Quét mã là vào thẳng thực đơn của bàn đó.'),
    scenes: [
      at('kh-quet-ma', 'Quét mã trên bàn', 'Mở máy ảnh, đưa vào mã trên bàn, rồi chạm vào đường dẫn hiện ra.', [
        'Đầu trang ghi tên bàn và tên quán. Thấy sai bàn thì báo nhân viên.',
        'Chưa mua vé thì trang hiện giá từng loại vé. Gọi nhân viên để mua.',
        'Chưa có vé, bạn vẫn xem được thực đơn.',
      ]),
      at('kh-ve', 'Vé và giờ ăn', 'Nhân viên bán vé xong thì trang của bạn tự đổi. Bạn không phải làm gì.', [
        'Trên cùng là loại vé, và số phút còn lại.',
        'Món trong vé gọi bao nhiêu cũng không tính thêm tiền.',
        'Món ngoài vé, như đồ uống, có ghi giá. Gọi thì cộng vào bill.',
      ]),
    ],
  },
  {
    id: 'kh-goi-mon',
    title: 'Gọi món',
    lead: say('Gọi món gồm ba bước: chọn món, xem lại, rồi gửi cho quán.'),
    scenes: [
      at('kh-tim-mon', 'Tìm và xem một món', 'Thực đơn dài thì tìm theo tên sẽ nhanh hơn kéo từng món.', [
        'Bấm kính lúp, gõ tên món. Không cần gõ dấu.',
        'Chạm vào món để xem ảnh lớn.',
        'Muốn dặn bếp thì ghi vào đây. Chọn số phần, rồi bấm Thêm món.',
      ]),
      at('kh-them-bot', 'Thêm nhanh, bớt nhanh', 'Món quen rồi thì không cần mở ra xem.', [
        'Bấm dấu cộng ngay trên ảnh món để thêm một phần.',
        'Thêm nhầm thì bấm dấu trừ.',
        'Gọi vừa đủ ăn. Hết lại gọi tiếp, trong giờ ăn gọi mấy lượt cũng được.',
      ]),
      at('kh-gui', 'Xem lại rồi gửi', 'Món mới chọn thì chưa tới bếp. Phải gửi thì quán mới nhận.', [
        'Bấm Xem món đã chọn. Kiểm lại món và số phần.',
        'Bấm Gửi cho quán.',
        'Lượt đầu tiên phải chờ nhân viên xác nhận. Trước lúc đó, bếp chưa làm.',
      ]),
    ],
  },
  {
    id: 'kh-trong-bua',
    title: 'Trong bữa ăn',
    lead: say('Gửi món xong, bạn theo dõi và gọi thêm ngay trên điện thoại, không phải vẫy tay.'),
    scenes: [
      at('kh-theo-doi', 'Xem món tới đâu', 'Phần Đã gọi cho biết từng món đang ở chặng nào.', [
        'Nhân viên đã xác nhận. Ba vạch dưới mỗi món là ba chặng: chờ bếp, đang nấu, sắp mang ra.',
        'Bếp bắt đầu nấu thì vạch thứ hai sáng lên. Trang tự đổi, không cần tải lại.',
        'Món mang ra bàn rồi thì chuyển xuống phần Đã mang ra.',
      ]),
      at('kh-goi-them', 'Gọi thêm', 'Ăn ngon miệng thì gọi thêm đúng món đó, không cần tìm lại.', [
        'Bấm Gọi thêm ở món đó.',
        'Mở món đã chọn, bấm Gửi bếp. Từ lượt này món xuống thẳng bếp, không phải chờ xác nhận.',
      ]),
      at('kh-goi-nguoi', 'Gọi nhân viên', 'Cần chén đũa, thêm nước lẩu, hay muốn hỏi gì, thì bấm một nút.', [
        'Bấm Gọi nhân viên ở đầu trang.',
        'Nút đổi chữ là quán đã nhận được. Bấm một lần là đủ.',
      ]),
      at('kh-het-gio', 'Khi hết giờ ăn', 'Gần hết giờ thì trang nhắc trước. Hãy gọi món cuối trong lúc này.', [
        'Hết giờ thì món trong vé không gọi thêm được. Món đã gửi trước đó vẫn được mang ra.',
        'Đồ uống và món tính tiền vẫn gọi được. Muốn ngồi thêm thì hỏi nhân viên.',
      ]),
    ],
  },
  {
    id: 'kh-ra-ve',
    title: 'Ra về',
    lead: say('Trước khi trả tiền, xem lại bill trên điện thoại của mình.'),
    scenes: [
      at('kh-tinh-tien', 'Xem bill, xin tính tiền', 'Số tiền ở đây chính là số trong máy của quán.', [
        'Vào Đã gọi, kéo xuống phần Tổng. Tiền vé và món ngoài vé nằm ở đây.',
        'Bấm Xin tính tiền. Nhân viên sẽ tới bàn để thu.',
        'Trang này không bao giờ hỏi mật khẩu, mã OTP hay số thẻ.',
      ]),
      at('kh-bao-sai', 'Bill không đúng thì báo', 'Bị đòi khác số trên điện thoại thì hỏi nhân viên trước. Vẫn chưa rõ thì báo chủ quán.', [
        'Bấm Bill này sai, rồi chọn chỗ sai.',
        'Ghi số tiền bạn bị đòi. Bấm Báo chủ quán.',
        'Lời báo tới thẳng chủ quán. Phục vụ và thu ngân không nhìn thấy.',
      ]),
    ],
  },
  {
    id: 'kh-outro',
    title: 'Kết',
    scenes: [
      words('guest', 'kh-ket', 'Ba điều cần nhớ', [
        'Quét đúng mã của bàn mình. Chọn xong phải bấm gửi. Xem lại bill trước khi trả tiền.',
        'Quên việc nào thì bấm tên việc đó cạnh phim để xem lại đúng đoạn.',
      ]),
    ],
  },
]
