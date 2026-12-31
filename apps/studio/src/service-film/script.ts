/**
 * Kịch bản phim tổng quan "Một ca tối ở quán buffet". Phim từng vai ở roles/, danh sách phim ở films.ts.
 * Dùng chung cho ba nơi: đọc lời (scripts/voice.ts), quay màn hình (apps/admin/film), dựng phim.
 * Mỗi câu là một nhịp: lời đọc, phụ đề và việc xảy ra trên màn hình cùng bắt đầu.
 */
export type Role = 'owner' | 'staff' | 'guest'
/** `desk`: màn hình máy tính. `phone`: một điện thoại. `duo`: hai máy cùng lúc. `title`: chữ. */
export type Layout = 'desk' | 'phone' | 'duo' | 'title'
export type Line = {
  /** Phụ đề. */
  text: string
  /** Cách đọc, khi khác phụ đề. */
  say?: string
}
/** `lead`: câu dẫn trước khi thao tác: sắp làm gì, vì sao. Cảnh chỉ có chữ thì không cần. */
export type Scene = { id: string; role: Role; who: string; title: string; layout: Layout; lead?: Line; lines: Line[] }
export type Chapter = { id: string; title: string; lead?: Line; scenes: Scene[] }

const l = (text: string, say?: string): Line => (say ? { text, say } : { text })

export const CHAPTERS: Chapter[] = [
  {
    id: 'intro',
    title: 'Mở đầu',
    scenes: [
      {
        id: 'mo-dau',
        role: 'owner',
        who: '',
        title: 'Một ca tối ở quán buffet',
        layout: 'title',
        lines: [
          l('Đây là một ca tối ở quán buffet, từ lúc chủ quán chuẩn bị tới lúc chốt tiền.'),
          l('Màn hình quay từ phần mềm đang chạy, trên một quán mẫu.'),
        ],
      },
    ],
  },
  {
    id: 'prepare',
    title: 'Chủ quán chuẩn bị',
    lead: l('Trước giờ mở cửa, chủ quán làm bốn việc trên máy tính.'),
    scenes: [
      {
        id: 'bat-ve',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Bật vé buffet',
        layout: 'desk',
        lead: l('Việc đầu tiên là bật phần vé buffet, vì quán mới chưa bật sẵn.', 'Việc đầu tiên là bật phần vé búp phê, vì quán mới chưa bật sẵn.'),
        lines: [
          l('Vé buffet mặc định đang tắt. Vào Thiết lập, gõ tìm chữ buffet.', 'Vé búp phê mặc định đang tắt. Vào Thiết lập, gõ tìm chữ búp phê.'),
          l('Bật Vé buffet rồi bấm Lưu thiết lập.', 'Bật Vé búp phê rồi bấm Lưu thiết lập.'),
        ],
      },
      {
        id: 'khai-ve',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Khai loại vé',
        layout: 'desk',
        lead: l('Tiếp theo, khai loại vé quán bán: giá, giờ ăn và món đi kèm.'),
        lines: [
          l('Vào Thực đơn, mở Vé buffet, bấm Thêm loại vé.', 'Vào Thực đơn, mở Vé búp phê, bấm Thêm loại vé.'),
          l('Đặt tên loại vé. Khách cũng thấy tên này.'),
          l('Mỗi hàng là một vé: người lớn 299.000, trẻ em 149.000.', 'Mỗi hàng là một vé: người lớn hai trăm chín mươi chín nghìn, trẻ em một trăm bốn mươi chín nghìn.'),
          l('Khách ngồi 120 phút. Quán ngừng nhận món trong vé trước khi hết giờ.', 'Khách ngồi một trăm hai mươi phút. Quán ngừng nhận món trong vé trước khi hết giờ.'),
          l('Chọn các nhóm món có trong vé. Đồ uống để ngoài nên vẫn tính tiền.'),
          l('Lưu lại là bán được ngay.'),
        ],
      },
      {
        id: 'nhan-vien',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Phân quyền nhân viên',
        layout: 'desk',
        lead: l('Có vé rồi, giờ xem ai trong quán được làm việc gì.'),
        lines: [
          l('Mỗi nhân viên một tài khoản, một vai trò.'),
          l('Bảng phân quyền cho biết vai nào làm được việc gì.'),
          l('Ví dụ, thêm giờ ăn buffet chỉ chủ quán và quản lý làm được.', 'Ví dụ, thêm giờ ăn búp phê chỉ chủ quán và quản lý làm được.'),
        ],
      },
      {
        id: 'ma-qr',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Mã QR cho từng bàn',
        layout: 'desk',
        lead: l('Việc cuối trước khi mở cửa là in mã, để khách tự gọi món.'),
        lines: [
          l('Mỗi bàn có một mã QR riêng. Tạo mã rồi in ra, dán lên bàn.', 'Mỗi bàn có một mã quy a riêng. Tạo mã rồi in ra, dán lên bàn.'),
          l('Mã bị lộ thì bấm đổi, mã cũ hết tác dụng.'),
        ],
      },
    ],
  },
  {
    id: 'welcome',
    title: 'Nhân viên đón khách',
    lead: l('Tới giờ bán. Thu ngân mở ca và nhận khách đặt trước, phục vụ bán vé cho khách mới vào.'),
    scenes: [
      {
        id: 'mo-ca',
        role: 'staff',
        who: 'Thu ngân',
        title: 'Mở ca',
        layout: 'desk',
        lead: l('Thu ngân phải mở ca thì mới thu tiền được.'),
        lines: [
          l('Đầu ca, thu ngân đếm tiền trong ngăn, ghi vào rồi mở ca.'),
          l('Từ lúc này, tiền mặt thu chi đều tính vào ca của người đó.'),
        ],
      },
      {
        id: 'dat-ban',
        role: 'staff',
        who: 'Thu ngân',
        title: 'Khách đặt bàn trước',
        layout: 'desk',
        lead: l('Có khách gọi điện giữ chỗ, và có khách đã đặt vừa tới.'),
        lines: [
          l('Khách gọi giữ chỗ cho ngày mai: ghi tên, số điện thoại, giờ và số người.'),
          l('Khách đặt hôm nay vừa tới. Bấm Nhận khách là mở bàn.'),
        ],
      },
      {
        id: 'ban-ve',
        role: 'staff',
        who: 'Phục vụ',
        title: 'Bán vé cho bàn',
        layout: 'phone',
        lead: l('Khách ngồi vào bàn thì bán vé trước, gọi món sau.'),
        lines: [
          l('Khách vãng lai vào bàn 1. Phục vụ mở bàn ngay trên điện thoại.', 'Khách vãng lai vào bàn một. Phục vụ mở bàn ngay trên điện thoại.'),
          l('Bấm Bán vé: hai người lớn, một trẻ em.'),
          l('Ghi đúng số khách thật. Bàn này bốn người, mới mua ba vé.'),
          l('Bán xong là đồng hồ chạy, và bàn hiện nhãn thiếu một vé.'),
        ],
      },
    ],
  },
  {
    id: 'guest',
    title: 'Khách tự gọi món',
    lead: l('Khách đã có vé. Từ đây, khách tự gọi món bằng điện thoại của mình.'),
    scenes: [
      {
        id: 'khach-goi',
        role: 'guest',
        who: 'Khách',
        title: 'Quét mã, chọn món',
        layout: 'phone',
        lead: l('Mã trên bàn mở ra thực đơn của đúng bàn đó.'),
        lines: [
          l('Khách quét mã trên bàn, không cần cài ứng dụng.'),
          l('Trên cùng là loại vé và thời gian còn lại.'),
          l('Món trong vé cứ chạm dấu cộng, không tính tiền.'),
          l('Đồ uống ngoài vé luôn hiện giá trước khi chọn.'),
          l('Xem lại món đã chọn rồi gửi cho quán.'),
        ],
      },
    ],
  },
  {
    id: 'service',
    title: 'Bếp và phục vụ',
    lead: l('Món khách gọi đi qua nhân viên, xuống bếp, rồi ra bàn. Phần này có cả lúc khách đổi ý hay đổi chỗ.'),
    scenes: [
      {
        id: 'xac-nhan',
        role: 'staff',
        who: 'Thu ngân, và điện thoại khách',
        title: 'Xác nhận lượt gọi đầu',
        layout: 'duo',
        lead: l('Khách vừa gửi món. Món chưa xuống bếp ngay, mà hiện ở máy thu ngân trước.'),
        lines: [
          l('Lượt gọi đầu tiên chờ nhân viên xác nhận, để chắc khách đang ngồi ở bàn.'),
          l('Bấm Nhận, gửi bếp. Từ lượt sau, món khách gọi xuống thẳng bếp.'),
        ],
      },
      {
        id: 'bep',
        role: 'staff',
        who: 'Bếp, và điện thoại khách',
        title: 'Bếp nhận món',
        layout: 'duo',
        lead: l('Món đã xuống bếp. Bên trái là màn hình bếp, bên phải là điện thoại của khách.'),
        lines: [
          l('Nhân viên vừa nhận, phiếu đã nằm trên màn hình bếp.'),
          l('Bếp bấm nấu cả phiếu. Điện thoại của khách đổi theo.'),
          l('Món nào xong thì báo xong món đó.'),
        ],
      },
      {
        id: 'mang-ra',
        role: 'staff',
        who: 'Phục vụ',
        title: 'Mang món ra bàn',
        layout: 'phone',
        lead: l('Bếp nấu xong, món chờ phục vụ mang ra bàn.'),
        lines: [
          l('Phục vụ thấy món đang chờ mang ra.'),
          l('Đặt món xuống bàn rồi bấm Đã ra.'),
        ],
      },
      {
        id: 'huy-mon',
        role: 'staff',
        who: 'Phục vụ xin, chủ quán duyệt',
        title: 'Hủy món cần duyệt',
        layout: 'duo',
        lead: l('Món đã gửi bếp mà khách muốn bỏ thì phải có người duyệt.'),
        lines: [
          l('Khách đổi ý một món. Phục vụ chỉ được xin hủy, kèm lý do.'),
          l('Chủ quán mở Cần duyệt, thấy món, bàn và người xin.'),
          l('Người xin không tự duyệt được cho mình.'),
        ],
      },
      {
        id: 'chuyen-ban',
        role: 'staff',
        who: 'Chủ quán, quản lý',
        title: 'Chuyển bàn',
        layout: 'desk',
        lead: l('Một bàn khác đang ăn thì muốn đổi chỗ.'),
        lines: [
          l('Khách muốn đổi chỗ: chọn Chuyển bàn, rồi chọn bàn trống.'),
          l('Vé, món đã gọi và giờ ăn đi theo khách.'),
        ],
      },
    ],
  },
  {
    id: 'checkout',
    title: 'Hết giờ, thu tiền',
    lead: l('Khách ăn xong hoặc hết giờ. Phần này gồm thêm giờ, thu tiền và chốt ca.'),
    scenes: [
      {
        id: 'them-gio',
        role: 'staff',
        who: 'Chủ quán, quản lý',
        title: 'Bàn hết giờ',
        layout: 'desk',
        lead: l('Vé có giờ ăn. Đây là cách biết bàn nào hết giờ, và thêm giờ khi cần.'),
        lines: [
          l('Sơ đồ bàn cho thấy bàn nào sắp hết giờ, bàn nào đã hết.'),
          l('Hết giờ thì món trong vé ngừng nhận. Món ngoài vé vẫn gọi được.'),
          l('Quản lý thêm 30 phút và chọn lý do. Lần thêm giờ được ghi vào nhật ký.'),
        ],
      },
      {
        id: 'thu-tien',
        role: 'staff',
        who: 'Thu ngân',
        title: 'Bán nốt vé, thu tiền',
        layout: 'desk',
        lead: l('Bàn 1 ăn xong. Thu ngân tính tiền rồi trả bàn.', 'Bàn một ăn xong. Thu ngân tính tiền rồi trả bàn.'),
        lines: [
          l('Bàn còn thiếu một vé so với số khách, thu ngân bán nốt.'),
          l('Bill chỉ có tiền vé và đồ uống. Món trong vé không cộng thêm.'),
          l('Nhập số tiền khách đưa, máy tính sẵn tiền thối.'),
          l('Bấm Đã nhận là xong, bàn trống trở lại.'),
        ],
      },
      {
        id: 'thieu-ve',
        role: 'staff',
        who: 'Thu ngân',
        title: 'Đóng bàn khi còn thiếu vé',
        layout: 'desk',
        lead: l('Có lúc số vé ít hơn số khách mà bàn vẫn phải đóng.'),
        lines: [
          l('Bàn 2 có bốn khách mà chỉ mua ba vé. Thu xong tiền, máy hỏi lý do.', 'Bàn hai có bốn khách mà chỉ mua ba vé. Thu xong tiền, máy hỏi lý do.'),
          l('Chọn lý do thì mới đóng được bàn. Chủ quán sẽ nhận cảnh báo.'),
        ],
      },
      {
        id: 'dong-ca',
        role: 'staff',
        who: 'Thu ngân',
        title: 'Đếm tiền, đóng ca',
        layout: 'desk',
        lead: l('Hết khách, thu ngân đếm tiền trong ngăn để chốt ca.'),
        lines: [
          l('Cuối ca, thu ngân đếm tiền và nhập trước. Máy chưa cho biết số phải có.'),
          l('Nhập xong mới hiện kết quả: khớp, thừa hay thiếu bao nhiêu.'),
        ],
      },
    ],
  },
  {
    id: 'review',
    title: 'Chủ quán xem lại',
    lead: l('Cuối ngày, chủ quán xem có gì bất thường, và bán được bao nhiêu vé.'),
    scenes: [
      {
        id: 'canh-bao',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Việc cần xem lại',
        layout: 'desk',
        lead: l('Trước hết là những việc máy thấy cần chủ quán xem.'),
        lines: [
          l('Cảnh báo nêu đúng việc cần xem: bàn đóng thiếu vé, ở bàn nào, bao nhiêu tiền.'),
          l('Nhật ký giữ lại ai thêm giờ, ai duyệt hủy, lúc nào. Không ai xóa được.'),
        ],
      },
      {
        id: 'bao-cao',
        role: 'owner',
        who: 'Chủ quán',
        title: 'Báo cáo vé buffet',
        layout: 'desk',
        lead: l('Sau cùng là số vé đã bán trong ngày.'),
        lines: [
          l('Báo cáo có số vé từng loại và tiền vé trong ngày.'),
        ],
      },
      {
        id: 'ket',
        role: 'owner',
        who: '',
        title: 'Bắt đầu từ Thiết lập',
        layout: 'title',
        lines: [
          l('Vậy là xong một ca. Để bắt đầu, vào Thiết lập và bật Vé buffet.', 'Vậy là xong một ca. Để bắt đầu, vào Thiết lập và bật Vé búp phê.'),
          l('Từng bước có ảnh nằm ở trang Hướng dẫn.'),
        ],
      },
    ],
  },
]
