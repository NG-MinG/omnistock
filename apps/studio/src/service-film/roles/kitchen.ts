import type { Chapter } from '../script.ts'
import { by, say, words } from './talk.ts'

const at = by('staff', 'Bếp', 'desk')

export const KITCHEN: Chapter[] = [
  {
    id: 'bp-intro',
    title: 'Mở đầu',
    scenes: [
      words('staff', 'bp-mo-dau', 'Việc của bếp', [
        'Phim này dành cho bếp và quầy pha chế.',
        'Cả ca chỉ cần để một màn hình mở sẵn, cạnh chỗ nấu. Món mới tự hiện, không cần ai mang giấy vào.',
      ]),
    ],
  },
  {
    id: 'bp-nau',
    title: 'Nhận phiếu và nấu',
    lead: say('Mỗi món đi qua ba chặng: mới gọi, đang nấu, và chờ mang ra. Bạn bấm để chuyển chặng.'),
    scenes: [
      at('bp-man-hinh', 'Đọc màn hình bếp', 'Làm quen với màn hình trước, vì bạn sẽ nhìn nó suốt ca.', [
        'Màn hình chia ba cột, từ trái sang phải: Mới gọi, Đang nấu, Chờ mang ra.',
        'Mỗi phiếu là một lượt gọi của một bàn. Trên cùng có tên bàn và thời gian đã chờ.',
        'Chờ lâu thì nhãn thời gian đổi màu đậm hơn. Làm phiếu đó trước.',
        'Khách dặn gì thì nằm ngay dưới tên món. Đọc trước khi bắt tay vào làm.',
      ]),
      at('bp-bat-dau', 'Bắt đầu nấu', 'Bấm đúng lúc cầm phiếu lên làm. Từ lúc này bếp không tự cho hủy món được nữa.', [
        'Chỉ làm trước một món thì bấm nút cạnh món đó.',
        'Làm cả phiếu một lượt thì bấm Nấu cả phiếu.',
        'Món đang làm chuyển sang cột giữa. Khách cũng thấy món của mình đang nấu.',
      ]),
      at('bp-nau-xong', 'Nấu xong', 'Món làm xong mà không bấm thì phục vụ không biết để mang ra.', [
        'Món nào xong thì bấm nút cạnh món đó.',
        'Điện thoại của phục vụ báo ngay: món này đang chờ mang ra.',
        'Xong hết phiếu thì bấm Xong cả phiếu cho nhanh.',
      ], { layout: 'duo', who: 'Bếp và phục vụ' }),
      at('bp-hoan-tac', 'Bấm nhầm thì hoàn tác', 'Tay ướt, bấm vội thì dễ nhầm. Máy cho bạn hai phút để sửa.', [
        'Món vừa bấm nằm ở cột Chờ mang ra. Bấm nút Hoàn tác.',
        'Món quay lại cột Đang nấu. Quá hai phút, hoặc món đã mang ra, thì nút này không còn.',
      ]),
    ],
  },
  {
    id: 'bp-thay-doi',
    title: 'Khi có thay đổi',
    lead: say('Khách đổi ý, hoặc bếp hết nguyên liệu. Hai việc này cần trả lời nhanh.'),
    scenes: [
      at('bp-xin-huy', 'Trả lời yêu cầu hủy món', 'Phục vụ xin hủy một món. Món chưa nấu thì bếp là người trả lời.', [
        'Phiếu có món xin hủy được viền nổi lên, kèm dòng Xin hủy món này.',
        'Chưa nấu thì bấm Chưa nấu, cho hủy. Món ra khỏi bill của khách.',
        'Món đã nấu thì bếp không tự cho hủy được. Phiếu ghi chờ quản lý duyệt, bạn cứ làm tiếp.',
      ]),
      at('bp-het-mon', 'Báo hết món', 'Hết nguyên liệu thì báo ngay, để khách không gọi món quán không làm được.', [
        'Vào Thực đơn, tìm món vừa hết rồi gạt công tắc tắt đi.',
        'Trên điện thoại của khách, món này ghi Hết món, không gọi được nữa.',
        'Có hàng lại thì gạt bật lên. Khách gọi được ngay.',
      ], { layout: 'duo', who: 'Bếp và khách' }),
    ],
  },
  {
    id: 'bp-khu-vuc',
    title: 'Bếp và quầy pha chế',
    lead: say('Quán có quầy pha riêng thì mỗi nơi chỉ nên thấy món của mình.'),
    scenes: [
      at('bp-khu', 'Chọn khu của mình', 'Quản lý đã chia sẵn: món ăn về bếp, đồ uống về quầy pha.', [
        'Bấm tên khu ở đầu trang. Máy đặt ở quầy pha chỉ còn thấy đồ uống.',
        'Con số cạnh tên khu là số món đang chờ ở khu đó.',
        'Bấm Tất cả để thấy lại mọi món. Tải lại trang, máy vẫn nhớ khu đang chọn.',
      ]),
    ],
  },
  {
    id: 'bp-cuoi-ca',
    title: 'Cuối ca',
    lead: say('Nguyên liệu hỏng mà không ghi thì sổ kho vẫn tưởng là còn.'),
    scenes: [
      at('bp-xuat-kho', 'Ghi nguyên liệu bỏ đi', 'Đồ hỏng, đồ rơi vỡ thì ghi xuất kho ngay trong ca.', [
        'Vào Kho, bấm Xuất, rồi chọn lý do.',
        'Nhập số lượng bỏ đi, ghi thêm vì sao.',
        'Bấm Xuất kho. Phiếu chờ quản lý duyệt, duyệt xong thì kho mới trừ.',
      ]),
    ],
  },
  {
    id: 'bp-outro',
    title: 'Kết',
    scenes: [
      words('staff', 'bp-ket', 'Ba điều cần nhớ', [
        'Bắt đầu nấu thì bấm. Nấu xong thì bấm. Hết món thì báo ngay.',
        'Quên việc nào thì bấm tên việc đó cạnh phim để xem lại đúng đoạn.',
      ]),
    ],
  },
]
