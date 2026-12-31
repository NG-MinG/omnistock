import type { Chapter } from '../script.ts'
import { by, say, words } from './talk.ts'

const at = by('staff', 'Phục vụ', 'phone')

export const WAITER: Chapter[] = [
  {
    id: 'pv-intro',
    title: 'Mở đầu',
    scenes: [
      words('staff', 'pv-mo-dau', 'Việc của người phục vụ', [
        'Phim này dành cho người phục vụ, từ lúc khách bước vào tới lúc khách ra về.',
        'Mọi việc làm trên điện thoại. Màn hình quay từ phần mềm đang chạy, trên một quán mẫu.',
      ]),
    ],
  },
  {
    id: 'pv-don-khach',
    title: 'Đón khách',
    lead: say('Trước khi bán gì, bạn cần biết bàn nào trống và bàn nào đang chờ mình.'),
    scenes: [
      at('pv-so-do', 'Đọc sơ đồ bàn', 'Sơ đồ bàn là màn hình bạn mở suốt ca. Nhìn một lượt là biết phải tới bàn nào.', [
        'Bàn trống thì chìm vào nền. Bàn có khách thì nổi lên, có số tiền và số khách.',
        'Hình đĩa thức ăn kèm con số là số món bếp nấu xong, đang chờ bạn mang ra.',
        'Bàn sắp hết giờ ăn có nhãn ghi số phút còn lại. Bạn nên báo khách trước.',
      ]),
      at('pv-khach-dat', 'Khách đã đặt bàn trước', 'Bàn đang giữ có ghi giờ và tên khách ngay trên ô bàn.', [
        'Bàn 2 đang giữ cho chị Lan. Khách tới, bạn chạm vào bàn đó.',
        'Máy hỏi ai vừa ngồi. Đúng chị Lan thì chọn Khách đặt, số khách được điền sẵn.',
        'Nếu là người khác thì chọn Khách khác, rồi tìm bàn khác cho chị Lan. Xong thì bấm Mở bàn.',
      ]),
      at('pv-ban-ve', 'Bán vé cho bàn', 'Quán buffet thu tiền theo vé, nên bán vé trước rồi mới gọi món. Giờ ăn tính từ lúc bán vé đầu tiên.', [
        'Mở bàn của khách, rồi bấm nút Bán vé.',
        'Bấm dấu cộng cho từng loại vé. Bàn này có ba người lớn và một trẻ em.',
        'Số khách ghi đúng số người ngồi thật, kể cả trẻ nhỏ. Rồi bấm Bán vé.',
        'Đầu trang hiện số khách, số vé và giờ ăn còn lại. Hai số này phải bằng nhau.',
      ]),
    ],
  },
  {
    id: 'pv-nhan-mon',
    title: 'Nhận món',
    lead: say('Khách có hai cách gọi món: nhờ bạn ghi giúp, hoặc tự quét mã QR trên bàn.'),
    scenes: [
      at('pv-goi-mon', 'Ghi món giúp khách', 'Khách không quen dùng điện thoại thì bạn ghi món giúp họ.', [
        'Bấm Gọi món. Món có chữ Trong vé thì không tính thêm tiền.',
        'Chạm vào món để thêm. Chạm lần nữa là thêm một phần.',
        'Đồ uống nằm ngoài vé nên có giá. Nhớ nói giá cho khách trước.',
        'Mở danh sách đã chọn, đọc lại cho khách nghe. Khách dặn gì thì bấm Ghi chú.',
        'Bấm Gửi bếp. Bếp thấy món ngay, bạn không phải chạy vào báo.',
      ]),
      at('pv-xac-nhan', 'Xác nhận món khách tự gọi', 'Mã QR ai cũng chụp lại được. Vì vậy lượt gọi đầu của mỗi điện thoại phải có người của quán xác nhận.', [
        'Lượt gọi mới hiện trên cùng, ở phần Khách đang chờ: bàn nào, gọi món gì.',
        'Nhìn xem bàn đó có khách thật không. Bàn trống, hoặc khách nói không gọi, thì bấm Không nhận.',
        'Đúng khách rồi thì bấm Nhận, gửi bếp. Các lượt sau của điện thoại này xuống thẳng bếp.',
      ]),
      at('pv-khach-can', 'Khách gọi nhân viên', 'Khách cần thêm chén đũa, hoặc muốn tính tiền, thì bấm gọi ngay trên điện thoại của họ.', [
        'Tên bàn và việc khách cần hiện ở đây.',
        'Tới bàn rồi mới bấm Đã tới, để đồng nghiệp biết đã có người lo.',
      ]),
    ],
  },
  {
    id: 'pv-tai-ban',
    title: 'Phục vụ tại bàn',
    lead: say('Khách đang ăn, việc của bạn là mang món ra đúng bàn và xử lý khi khách đổi ý.'),
    scenes: [
      at('pv-mang-ra', 'Mang món ra bàn', 'Món bếp làm xong luôn nằm trên cùng, vì để lâu sẽ nguội.', [
        'Chạm vào bàn có món chờ mang ra.',
        'Đặt món xuống bàn rồi mới bấm dấu kiểm ở món đó.',
        'Mang đủ một lần thì bấm Đã ra hết món cho nhanh.',
      ]),
      at('pv-huy-mon', 'Khách đổi ý, xin hủy món', 'Món đã gửi bếp thì không tự xóa được. Bạn gửi yêu cầu, người khác duyệt.', [
        'Bấm dấu nhân ở món cần hủy, rồi chọn lý do. Gọi nhiều phần thì chỉnh số phần muốn hủy.',
        'Bấm Xin hủy. Món ghi Chờ duyệt hủy, và vẫn tính tiền cho tới khi được duyệt.',
        'Bếp chưa nấu thì bếp cho hủy được. Đã nấu rồi thì phải hỏi quản lý.',
      ]),
      at('pv-them-khach', 'Có người tới sau', 'Bàn có thêm người thì bán thêm vé. Giờ ăn của cả bàn không đổi.', [
        'Bấm ba chấm cạnh loại vé, chọn Bán thêm vé, rồi thêm một vé người lớn.',
        'Sửa lại số khách cho đúng rồi bấm bán. Quên bước này thì lúc tính tiền sẽ báo thiếu vé.',
      ]),
    ],
  },
  {
    id: 'pv-doi-ban',
    title: 'Khi bàn thay đổi',
    lead: say('Khách muốn đổi chỗ, muốn kê thêm bàn, hoặc ngồi quá giờ. Mỗi việc có một cách làm riêng.'),
    scenes: [
      at('pv-chuyen-ban', 'Chuyển khách sang bàn khác', 'Khách đổi chỗ thì chuyển bàn trên máy ngay, để bếp và đồng nghiệp mang món đúng chỗ.', [
        'Bấm nút ba chấm ở đầu trang, chọn Chuyển bàn.',
        'Chọn bàn trống khách muốn sang, rồi bấm Chuyển.',
        'Món, vé và giờ ăn đi theo khách. Khách không phải quét lại mã.',
      ]),
      at('pv-gop-ban', 'Gộp hai bàn', 'Nhóm đông cần kê thêm bàn thì gộp lại, để cả nhóm chung một bill.', [
        'Vẫn ở nút ba chấm, chọn Gộp bàn.',
        'Chọn bàn trống bên cạnh, rồi bấm Gộp.',
        'Hai bàn giờ là một. Hai bàn đang ăn hai loại vé khác nhau thì không gộp được.',
      ]),
      at('pv-het-gio', 'Bàn hết giờ ăn', 'Hết giờ thì máy tự ngừng nhận món trong vé. Bạn không phải đứng canh đồng hồ.', [
        'Đầu trang ghi Hết giờ. Món đã gọi trước đó vẫn được mang ra.',
        'Món trong vé không chọn được nữa. Đồ uống và món tính tiền vẫn gọi được.',
        'Khách muốn ngồi thêm thì báo quản lý. Phục vụ không tự thêm giờ được.',
      ]),
    ],
  },
  {
    id: 'pv-khach-ve',
    title: 'Khách ra về',
    lead: say('Thu tiền là việc của thu ngân. Phần của bạn là kiểm lại bàn trước khi khách đứng lên.'),
    scenes: [
      at('pv-kiem-bill', 'Kiểm bill trước khi thu', 'Sai sót tìm ra lúc khách còn ngồi thì dễ sửa. Khách về rồi thì rất khó.', [
        'Nhìn số khách và số vé. Thiếu vé thì bán thêm ngay lúc này.',
        'Món tính tiền và tổng tiền nằm ở dưới. Bấm In tạm tính để đưa khách xem.',
        'Khách đồng ý thì mời ra quầy, hoặc báo thu ngân tới bàn.',
      ]),
      at('pv-bao-tin', 'Báo tin cho chủ quán', 'Thấy chuyện không ổn trong ca thì bạn báo thẳng cho chủ quán được. Quản lý không đọc được tin này.', [
        'Vào Báo tin, kể chuyện bạn thấy: việc gì, bàn nào, lúc mấy giờ.',
        'Chủ quán không thấy tên bạn, trừ khi bạn bật mục này. Xong thì bấm Gửi.',
      ]),
    ],
  },
  {
    id: 'pv-outro',
    title: 'Kết',
    scenes: [
      words('staff', 'pv-ket', 'Ba điều cần nhớ', [
        'Bán vé trước khi gọi món. Ghi đúng số khách. Mang món ra rồi mới bấm.',
        'Quên việc nào thì bấm tên việc đó cạnh phim để xem lại đúng đoạn.',
      ]),
    ],
  },
]
