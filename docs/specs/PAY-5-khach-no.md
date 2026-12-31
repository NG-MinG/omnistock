# CRM-1, PAY-5: Hồ sơ khách và khách nợ

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (tiền, ca, dữ liệu cá nhân, migration)

> Các mức số ở đây là mặc định, chủ quán đổi được ở Thiết lập: [TEN-9](TEN-9-cau-hinh.md).

## Vấn đề
Quán ghi nợ khách quen vào sổ tay hoặc nhớ trong đầu. Trên phần mềm, bill nợ hoặc phải để mở mãi, hoặc bị ghi là đã thu tiền mặt khiến ca lệch. Không ai biết khách nào nợ bao nhiêu, từ khi nào, và thu ngân có thể thu tiền rồi nói "khách ghi nợ".

## Phạm vi
**Làm:** hồ sơ khách (tên, số điện thoại, đồng ý nhận tin); ghi nợ một phần hoặc cả bill ở bàn, mang đi, đơn hàng; hạn mức và số ngày được nợ theo khách; thu nợ bằng tiền mặt trong ca; sổ nợ từng khách; nợ đầu kỳ và điều chỉnh; hoàn, đổi, trả hàng của bill nợ; xóa thông tin cá nhân khi khách yêu cầu.

**Không làm:** thu nợ bằng chuyển khoản (chờ PAY-2); tích điểm, voucher, gắn khách vào bill trả đủ tiền (nay có ở [CRM-2](CRM-2-diem-hang-voucher.md), kèm quyền thu ngân thêm nhanh khách, không đặt được mức nợ); nhắc nợ qua Zalo; nhập danh sách khách từ file (chờ L9); khách tự xem hồ sơ trên web.

## Quy tắc
1. Khách thuộc cả quán, dùng chung mọi cửa hàng. Số điện thoại không bắt buộc, đã có thì không trùng trong quán.
2. Hạn mức mặc định **0**, tức không được nợ. Chủ hoặc quản lý đặt hạn mức và số ngày được nợ; đó chính là bước duyệt, có nhật ký.
3. Ghi nợ là một **cách trả** của bill: bill thành trả đủ, doanh thu ghi lúc bán. Người ghi phải đang giữ ca. Tiền phải có trong két **không** đổi.
4. Nợ sau khi ghi không vượt hạn mức, với mọi vai trò. Khách có khoản quá hạn thì thu ngân không ghi thêm được; chủ và quản lý thì được.
5. Thu nợ là tiền vào két của ca, không phải doanh thu. Không thu quá số đang nợ. Có hiệu lực ngay vì khách đã đưa tiền.
6. Trả trước cho khoản cũ nhất. Khoản cũ nhất chưa trả hết mà quá số ngày được nợ thì khách là "quá hạn".
7. Hoàn tiền, trả hàng của phần đã ghi nợ: **trừ nợ trước**; khách đã trả bớt nợ thì phần vượt nợ còn lại mới ra tiền mặt. Bill trả vừa tiền mặt vừa ghi nợ thì trừ phần nợ trước.
8. Nợ không bao giờ âm. Khách vừa trả nợ trong lúc yêu cầu hoàn đang chờ duyệt thì từ chối duyệt (`DEBT_CHANGED`), lập lại yêu cầu.
9. Đổi hàng: tiền mặt được cấn sang đơn đổi trước, thiếu thì phần nợ chuyển sang đơn đổi và khách vẫn nợ phần đó.
10. Một bill chỉ ghi nợ cho một khách.
11. Sổ nợ chỉ ghi thêm. Nợ đầu kỳ, xóa nợ khó đòi, sửa sai: chủ quán ghi dòng điều chỉnh, có lý do.
12. Xóa thông tin khách: chủ quán làm, chỉ khi hết nợ. Tên, số điện thoại bị xóa; dòng sổ và bill vẫn giữ.

## Quyền
| | Chủ quán | Quản lý | Thu ngân |
|---|:-:|:-:|:-:|
| Tìm khách để ghi nợ, thu nợ | ✓ | ✓ | ✓, số điện thoại bị che |
| Danh sách khách, sổ nợ, thêm, sửa, đặt hạn mức | ✓ | ✓ | |
| Điều chỉnh nợ, xóa thông tin | ✓ | | |

Phục vụ, bếp, kho, đại lý: không thấy khách.

## Tiêu chí chấp nhận
- AC1. Bill 200.000, ghi nợ hết → bill đủ, nợ 200.000, ca đếm bằng đầu ca thì lệch 0, "Ghi nợ" của ca 200.000.
- AC2. Hạn mức 300.000, đang nợ 200.000: ghi 100.000 được, 100.001 → `CREDIT_LIMIT`. Hai máy cùng ghi thì tổng không vượt.
- AC3. Trả một phần tiền mặt, phần còn lại ghi nợ → bill đủ. Ghi quá số còn thiếu → `OVERPAID`.
- AC4. Thu nợ 150.000 → nợ giảm, tiền phải có của ca tăng 150.000, doanh số không đổi. Thu quá nợ → `DEBT_OVERPAID`. Gửi lại → không ghi thêm.
- AC5. Quá hạn: thu ngân → `CREDIT_OVERDUE`, quản lý ghi được. Trả hết khoản cũ nhất → hết quá hạn.
- AC6. Trả hàng bill nợ 200.000 khi còn nợ đủ → nợ về 0, két ra 0. Đã trả 150.000 → nợ trừ 50.000, két ra 150.000.
- AC7. Khách trả nợ khi yêu cầu hoàn đang chờ → `DEBT_CHANGED`, không ghi gì.
- AC8. Đổi hàng của bill nợ: rẻ hơn thì nợ giảm phần chênh; đắt hơn thì nợ giữ nguyên và đơn đổi còn thiếu phần chênh. Két không đổi.
- AC9. Thu ngân: không xem danh sách, không thêm, không sửa khách; tìm phải từ 3 ký tự, tối đa 10 người, số điện thoại chỉ hiện 3 số cuối. Quán khác không thấy.
- AC10. Xóa thông tin: còn nợ → `CUSTOMER_OWES`; hết nợ → không còn tên, số điện thoại ở bất kỳ bảng nào, kể cả nhật ký.
- AC11. Nâng cấp: lần thu, lần hoàn cũ là tiền mặt, số của ca cũ không đổi.

## Lạm dụng
- **Thu tiền mặt rồi ghi khách nợ:** ca có dòng "Ghi nợ" riêng, sổ ghi rõ ai ghi; hạn mức chặn số lớn. Khách bị đòi sẽ lộ, nên không cho thu ngân ghi khi đã quá hạn.
- **Thu nợ rồi bỏ túi:** nợ không giảm nên khách vẫn bị nhắc. Chủ xem sổ, thấy khoản quá hạn.
- **Thu ngân lấy danh sách khách:** không có danh sách, chỉ tìm được từng người, số bị che, có giới hạn tần suất.
- **Quản lý xóa nợ cho người quen:** không điều chỉnh được; hạn mức thay đổi có nhật ký.
- **Chủ giấu doanh thu:** doanh thu ghi lúc bán, ghi nợ không làm giảm.

## Dữ liệu và API
V32: `customer`, `customer_entry` (chỉ ghi thêm), `customer_consent` (chỉ ghi thêm), đều RLS; `payment.method` thêm `CREDIT`, `payment.customer_id`; `refund.to_debt`; `cash_movement.kind` thêm `DEBT_PAID`, `cash_movement.customer_id`.
Module mới `customer`, cho `payment` gọi qua `Customers`.
API: `/customers`, `/customers/lookup`, `/customers/{id}`, `/customers/{id}/ledger`, `/customers/{id}/adjustments/{entryId}`, `/customers/{id}/erasure`; `PUT /stores/{s}/orders/{o}/credits/{id}`, `PUT /stores/{s}/shifts/{shift}/debt-payments/{id}`.
Thứ tự khóa: đơn → ca → khách → nhật ký.

## Dữ liệu cá nhân và pháp lý
Tên, số điện thoại, do quán nhập để theo dõi nợ. Đồng ý nhận tin là mục đích riêng, mặc định không, lưu từng lần đổi kèm phiên bản văn bản và người ghi. Không đưa tên, số điện thoại vào nhật ký vì nhật ký không xóa được. **Chưa xác minh**, chờ luật sư: câu chữ xin đồng ý, căn cứ lưu số điện thoại để đòi nợ, thời hạn giữ.

## Phát hành
Chỉ thêm bảng và cột có mặc định. Hạn mức mặc định 0 nên quán đang chạy không đổi gì. Khi đã có bill ghi nợ thì không lùi về bản cũ được: bản cũ sẽ tính khoản nợ thành tiền mặt.

## Câu hỏi còn mở
- Quán thật có cần khách ký xác nhận nợ trên phiếu không? Hỏi ở P0-18.
