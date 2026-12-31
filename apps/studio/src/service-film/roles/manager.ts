import type { Chapter } from '../script.ts'
import { by, say, words } from './talk.ts'

const owner = by('owner', 'Chủ quán, quản lý', 'desk')
const only = { who: 'Chỉ chủ quán' }

export const MANAGER: Chapter[] = [
  {
    id: 'ql-intro',
    title: 'Mở đầu',
    scenes: [
      words('owner', 'ql-mo-dau', 'Việc của quản lý', [
        'Phim này dành cho chủ quán và quản lý.',
        'Có ba phần: dựng quán, trông ca đang chạy, và xem lại cuối ngày.',
      ]),
    ],
  },
  {
    id: 'ql-dung-quan',
    title: 'Dựng quán',
    lead: say('Những việc này làm một lần lúc đầu. Sau đó chỉ vào lại khi cần đổi.'),
    scenes: [
      owner('ql-ve', 'Khai loại vé', 'Quán bán được nhiều loại vé cùng lúc. Ở đây ta thêm một loại vé hải sản, giá cao hơn.', [
        'Vào Thực đơn, mở Vé buffet, bấm Thêm loại vé. Chưa thấy thẻ này thì bật ở Thiết lập.',
        'Đặt tên loại vé. Tên này khách thấy trên điện thoại, và in trên bill.',
        'Mỗi hàng là một vé: người lớn 399.000, trẻ em 199.000. Trẻ nhỏ miễn phí thì khai giá 0, để vẫn đếm đủ khách.',
        'Đặt số phút được ngồi, và ngừng nhận món trước bao lâu, để bếp kịp làm xong.',
        'Đánh dấu các nhóm món khách được gọi. Nhóm không đánh dấu thì vẫn tính tiền.',
        'Bấm Lưu loại vé. Bàn đang ăn giữ nguyên giá cũ, bàn mở sau mới theo loại vé này.',
      ]),
      owner('ql-ban', 'Thêm bàn', 'Kê thêm bàn ngoài sân thì khai trên máy, để phục vụ mở được bàn đó.', [
        'Vào Bàn, chọn Sắp xếp bàn, rồi bấm Thêm bàn.',
        'Ghi khu vực, tên bàn và số lượng. Bàn cùng khu vực sẽ nằm cạnh nhau trên sơ đồ.',
        'Bàn mới hiện ngay trong danh sách.',
      ]),
      owner('ql-ma-qr', 'Mã QR cho từng bàn', 'Mỗi bàn một mã riêng. Nhờ vậy máy biết món khách gọi là của bàn nào.', [
        'Bàn mới thêm chưa có mã. Bấm Tạo mã.',
        'Bấm In rồi dán đúng mã vào đúng bàn.',
        'Mã bị chụp mang ra ngoài thì đổi mã của riêng bàn đó. Mã cũ hết dùng ngay.',
      ]),
      owner('ql-moi', 'Mời nhân viên', 'Mỗi người một tài khoản riêng. Dùng chung tài khoản thì sau này không biết ai đã làm gì.', [
        'Vào Nhân viên, bấm Mời nhân viên. Ghi tên và email của người đó.',
        'Chọn vai trò. Vai trò quyết định họ thấy gì và làm được gì.',
        'Bấm Tạo lời mời, rồi chép liên kết này gửi cho họ. Liên kết chỉ hiện một lần.',
      ]),
      owner('ql-quyen', 'Xem ai làm được gì', 'Trước khi giao việc, xem bảng quyền để biết vai nào làm được việc nào.', [
        'Mở thẻ Phân quyền. Mỗi cột là một vai, dấu kiểm nghĩa là làm được.',
        'Ví dụ, chỉ chủ quán và quản lý được thêm giờ ăn buffet.',
      ]),
      owner('ql-muc-giam', 'Đặt mức giảm giá', 'Không muốn duyệt từng khoản nhỏ thì cho thu ngân tự giảm trong một mức.', [
        'Vào Thiết lập, phần Tiền và ngày bán, mở Mức giảm giá.',
        'Thu ngân tự giảm tới 5%. Quá mức này thì phải có người duyệt.',
        'Bấm Lưu mức giảm. Mức tính trên cả đơn, nên chia nhỏ ra cũng không vượt được.',
      ], only),
    ],
  },
  {
    id: 'ql-trong-ca',
    title: 'Trông ca đang chạy',
    lead: say('Quán đang đông, bạn chỉ cần để mắt ba chỗ: sơ đồ bàn, giờ ăn, và việc chờ duyệt.'),
    scenes: [
      owner('ql-san', 'Nhìn cả quán một lượt', 'Sơ đồ bàn cho biết quán đang nghẽn ở đâu.', [
        'Dải số trên cùng: tiền chưa thu, bàn có khách, món chờ mang ra, món chờ bếp.',
        'Món chờ mang ra nhiều thì thiếu người bưng. Món chờ bếp nhiều thì bếp đang quá tải.',
        'Bấm Sắp hết giờ để chỉ xem các bàn cần nhắc khách.',
      ]),
      owner('ql-them-gio', 'Thêm giờ ăn', 'Bếp ra món chậm thì nên bù giờ cho khách. Chỉ quản lý và chủ quán làm được.', [
        'Mở bàn đã hết giờ, bấm Thêm giờ.',
        'Chọn số phút và lý do. Mỗi bàn thêm tối đa 120 phút, không tính tiền.',
        'Khách gọi món tiếp được ngay. Lần thêm giờ này được ghi vào nhật ký.',
      ]),
      owner('ql-duyet-huy', 'Duyệt hủy món', 'Nhân viên xin, bạn quyết. Người xin không bao giờ tự duyệt được cho mình.', [
        'Số cạnh Cần duyệt là số việc đang chờ. Bấm vào để xem.',
        'Mỗi việc ghi món gì, bàn nào, ai xin, vì sao, và bếp đã nấu chưa.',
        'Đã nấu mà cho hủy thì quán chịu hao hụt. Đồng ý thì bấm Cho hủy.',
      ]),
      owner('ql-duyet-giam', 'Duyệt giảm giá', 'Khoản giảm cũng nằm ở Cần duyệt, và bill chưa đổi cho tới khi bạn trả lời.', [
        'Xem số tiền giảm, số còn phải trả, và người xin.',
        'Không đồng ý thì bấm Không giảm, khách trả đủ như cũ.',
        'Đồng ý thì bấm Cho giảm. Thu ngân thấy số mới ngay.',
      ]),
    ],
  },
  {
    id: 'ql-cuoi-ngay',
    title: 'Xem lại cuối ngày',
    lead: say('Mười phút cuối ngày trả lời ba câu: tiền đủ không, có gì bất thường không, và bán được bao nhiêu.'),
    scenes: [
      owner('ql-trong-ngay', 'Xem Trong ngày', 'Trang này gom mọi thứ của một ngày vào một chỗ.', [
        'Việc cần xem nằm trên cùng: ca lệch tiền, việc chờ duyệt, cảnh báo.',
        'Số Bán được chỉ tính đơn đã đóng bàn. Bàn đang ăn chưa nằm trong đó.',
        'Phần Các ca cho biết ai giữ ngăn tiền, phải có bao nhiêu và đếm được bao nhiêu.',
      ]),
      owner('ql-canh-bao', 'Xử lý cảnh báo', 'Cảnh báo chỉ nêu việc lạ, không nói ai sai. Hỏi người liên quan trước khi kết luận.', [
        'Mỗi cảnh báo ghi rõ bàn nào, bao nhiêu tiền, và ai liên quan.',
        'Hỏi xong thì bấm Ghi kết luận, chọn kết quả và ghi bạn đã tìm hiểu được gì.',
        'Bấm Ghi kết luận. Kết luận không sửa lại được, và có tên người ghi.',
      ]),
      owner('ql-nhat-ky', 'Tra lại ai đã làm gì', 'Nhật ký ghi mọi việc quan trọng. Không ai sửa hay xóa được, kể cả chủ quán.', [
        'Vào Nhật ký. Mỗi dòng có giờ, việc, và người làm.',
        'Chọn một người để chỉ xem việc của người đó.',
        'Bấm vào một dòng để xem đủ: lý do, giá trị cũ và mới.',
      ], only),
      owner('ql-bao-cao', 'Xem báo cáo', 'Sau cùng là số vé và tiền vé đã bán.', [
        'Vào Báo cáo, chọn khoảng ngày muốn xem.',
        'Phần Vé buffet cho biết mỗi loại bán được bao nhiêu vé, bao nhiêu tiền.',
      ]),
    ],
  },
  {
    id: 'ql-outro',
    title: 'Kết',
    scenes: [
      words('owner', 'ql-ket', 'Ba điều cần nhớ', [
        'Mỗi người một tài khoản. Duyệt trong lúc khách còn ngồi. Mỗi tối xem Trong ngày một lần.',
        'Quên việc nào thì bấm tên việc đó cạnh phim để xem lại đúng đoạn.',
      ]),
    ],
  },
]
