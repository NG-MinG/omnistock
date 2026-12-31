import type { Chapter } from '../script.ts'
import { by, say, words } from './talk.ts'

const at = by('staff', 'Thu ngân', 'desk')

export const CASHIER: Chapter[] = [
  {
    id: 'tn-intro',
    title: 'Mở đầu',
    scenes: [
      words('staff', 'tn-mo-dau', 'Việc của thu ngân', [
        'Phim này dành cho thu ngân: mở ca, thu tiền, xử lý các trường hợp khó, rồi đóng ca.',
        'Bạn là người giữ ngăn tiền. Làm đúng thứ tự trong phim thì cuối ca sẽ khớp.',
      ]),
    ],
  },
  {
    id: 'tn-dau-ca',
    title: 'Đầu ca',
    lead: say('Chưa mở ca thì máy không cho thu tiền. Vì vậy đây luôn là việc đầu tiên.'),
    scenes: [
      at('tn-mo-ca', 'Mở ca', 'Đếm tiền lẻ đang có trong ngăn trước, rồi mới bấm mở ca.', [
        'Vào Tiền và ca, bấm Mở ca. Nhập đúng số tiền bạn vừa đếm.',
        'Đọc lại số tiền ghi trên nút rồi bấm. Từ đây bạn chịu trách nhiệm ngăn tiền này.',
        'Dòng này cho biết bạn đang giữ ngăn nào, từ lúc mấy giờ.',
      ]),
      at('tn-dat-ban', 'Ghi khách đặt bàn', 'Khách gọi điện giữ bàn thì ghi ngay trong lúc nghe máy, để không xếp nhầm người khác vào.', [
        'Vào Đặt bàn, bấm Đặt bàn. Ghi tên, số điện thoại và số khách.',
        'Chọn giờ khách tới và bàn muốn giữ. Bàn đã có người đặt trùng giờ thì máy sẽ báo.',
        'Bấm Giữ chỗ. Tới giờ, sơ đồ bàn tự nhắc là bàn này đang giữ.',
      ]),
    ],
  },
  {
    id: 'tn-thu',
    title: 'Thu tiền',
    lead: say('Thu tiền luôn theo một thứ tự: kiểm vé, kiểm bill, đọc số tiền, cầm tiền, rồi mới bấm.'),
    scenes: [
      at('tn-kiem-bill', 'Kiểm bill trước khi thu', 'Nhìn lướt một lần trước khi đọc số tiền cho khách.', [
        'Mở bàn của khách. Số vé phải bằng số khách.',
        'Món ghi Trong vé thì không tính tiền. Đồ uống và món ngoài vé thì có giá.',
        'Khách muốn xem trước thì bấm In tạm tính. Nên giảm giá trước bước này.',
      ]),
      at('tn-thu-tien', 'Thu tiền mặt', 'Đọc số tiền cho khách nghe, nhận tiền, thối tiền, rồi mới bấm xác nhận.', [
        'Bấm Thu. Số tiền trên nút là tổng phải thu.',
        'Nhập số tiền khách đưa. Máy tính luôn số phải thối.',
        'Cầm đủ tiền rồi mới bấm Đã nhận. Thu đủ thì bàn tự đóng.',
      ]),
      at('tn-chia-tien', 'Nhiều người trả chung một bill', 'Hai người chia đôi tiền thì không cần tách bill. Chỉ cần thu hai lần.', [
        'Bấm Thu, rồi sửa Số tiền thu thành phần của người thứ nhất.',
        'Nhận tiền rồi bấm Đã nhận. Máy ghi lại lần thu này và báo còn thiếu bao nhiêu.',
        'Người thứ hai trả nốt phần còn lại. Đủ tiền thì bàn mới đóng.',
      ]),
      at('tn-tach-bill', 'Khách trả riêng từng món', 'Có người muốn trả riêng phần của mình thì tách bill, để mỗi người thấy đúng món mình trả.', [
        'Bấm ba chấm cạnh In tạm tính, chọn Tách bill.',
        'Đánh dấu món của người trả riêng, rồi chuyển sang bill mới.',
        'Bàn giờ có hai bill. Chọn từng bill để thu, hai khoản không lẫn vào nhau.',
      ]),
      at('tn-thieu-ve', 'Bàn thiếu vé', 'Số khách nhiều hơn số vé thì hỏi khách trước. Có thể còn người chưa mua vé.', [
        'Bàn này có bốn khách mà chỉ có ba vé, nên máy nhắc ngay từ đầu.',
        'Thu xong, máy hỏi vì sao thiếu. Hãy chọn đúng lý do thật.',
        'Bấm Vẫn đóng. Thiếu nhiều tiền thì chủ quán nhận được cảnh báo, kèm lý do bạn chọn.',
      ]),
    ],
  },
  {
    id: 'tn-duyet',
    title: 'Việc cần người duyệt',
    lead: say('Giảm giá và hoàn tiền rất dễ nhầm, nên luôn có người thứ hai xem lại.'),
    scenes: [
      at('tn-giam-gia', 'Giảm giá cho khách', 'Giảm giá phải làm trước khi thu tiền. Thu rồi thì không giảm được nữa.', [
        'Bấm ba chấm cạnh In tạm tính, chọn Giảm giá.',
        'Chọn mức giảm và lý do, rồi bấm nút giảm.',
        'Nhãn Chờ duyệt nghĩa là tổng tiền chưa đổi. Đừng thu vội.',
        'Quản lý xem trên điện thoại rồi bấm Cho giảm. Lúc này bill mới giảm.',
      ], { layout: 'duo', who: 'Thu ngân và quản lý' }),
      at('tn-hoan-tien', 'Thu nhầm, phải hoàn tiền', 'Lần thu đã ghi thì không sửa và không xóa được. Thu nhầm thì hoàn lại.', [
        'Mở lại đơn đã thu, bấm Hoàn tiền ở đúng lần thu đó.',
        'Nhập số tiền hoàn và ghi rõ lý do, rồi bấm Xin hoàn.',
        'Lần hoàn đang chờ duyệt. Chưa đưa tiền cho khách tới khi quản lý đồng ý.',
      ]),
    ],
  },
  {
    id: 'tn-ngoai-ban',
    title: 'Tiền không qua bàn',
    lead: say('Có hai khoản hay bị quên: khách mua mang về, và tiền quán lấy ra chi vặt.'),
    scenes: [
      at('tn-mang-di', 'Bán mang đi', 'Khách mua mang về thì không cần mở bàn.', [
        'Vào Mang đi, chạm món khách mua, rồi ghi tên để gọi khi xong.',
        'Bấm Gửi bếp. Máy hỏi thu tiền luôn, vì khách mang đi thường trả trước.',
        'Nhận tiền rồi bấm Đã nhận. Món xong thì gọi đúng tên khách.',
      ]),
      at('tn-chi-khac', 'Lấy tiền ra chi vặt', 'Lấy tiền trong ngăn đi mua đá mà không ghi thì cuối ca sẽ thiếu đúng số đó.', [
        'Ở Tiền và ca, bấm Chi khác ngay lúc lấy tiền ra.',
        'Ghi số tiền và lý do, rồi bấm ghi.',
        'Khoản chi hiện ở đây. Nhắc quản lý duyệt trước khi bạn đóng ca.',
      ]),
    ],
  },
  {
    id: 'tn-cuoi-ca',
    title: 'Cuối ca',
    lead: say('Đóng ca là đếm tiền thật trước, xem số của máy sau. Làm ngược lại thì số đếm không còn ý nghĩa.'),
    scenes: [
      at('tn-dong-ca', 'Đếm tiền, đóng ca', 'Đếm hết tiền trong ngăn, gồm cả tiền lẻ đầu ca.', [
        'Bấm Đóng ca, rồi nhập số tiền bạn đếm được.',
        'Máy không cho xem số phải có trước khi bạn gửi. Gửi rồi thì không sửa được, nên đếm lại cho chắc.',
        'Bấm Đã đếm. Kết quả hiện ngay: ca khớp, thiếu hay thừa bao nhiêu.',
        'Bấm Xem cách tính để thấy từng khoản vào, ra. Lệch ở đâu thì tìm từ đây.',
      ]),
    ],
  },
  {
    id: 'tn-outro',
    title: 'Kết',
    scenes: [
      words('staff', 'tn-ket', 'Ba điều cần nhớ', [
        'Cầm tiền rồi mới bấm. Việc cần duyệt thì chờ duyệt. Đếm tiền thật trước khi đóng ca.',
        'Quên việc nào thì bấm tên việc đó cạnh phim để xem lại đúng đoạn.',
      ]),
    ],
  },
]
