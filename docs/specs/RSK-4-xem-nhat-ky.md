# RSK-4: Chủ quán xem nhật ký

**Trạng thái:** Đã duyệt 29/12/2026 · **Mức rủi ro:** Đỏ (quyền, migration, dữ liệu về nhân viên) · **Người duyệt:** chủ dự án · **Đã làm 29/12/2026**, chờ người review ([kết quả](../kiem-thu/80-nhat-ky-loi-moi.md)). Chỗ khác bản duyệt: [cuối trang](#khác-bản-đã-duyệt)

## Vấn đề
Máy chủ ghi khoảng 120 loại việc vào nhật ký không sửa được ([RSK-1](RSK-1-neo-nhat-ky.md)): đổi giá, đổi quyền, duyệt hoàn tiền, in lại bill. Nhưng không có màn hình hay API nào để đọc. Chủ quán hỏi "ai đổi giá món này" thì chỉ người vào được database mới trả lời được.

Nhiều đặc tả, và cả câu chữ trên màn hình, coi nhật ký là biện pháp chống gian lận. Biện pháp đó chưa có tác dụng khi chủ quán không xem được.

## Phạm vi
**Làm:** màn **Nhật ký** trong nhóm Quản lý, chỉ đọc, dành cho chủ quán; lọc theo ngày, người, nhóm việc; mở một dòng để xem trước và sau.

**Không làm đợt này:**
- Quản lý xem nhật ký (xem câu hỏi mở 1).
- Lọc theo cửa hàng: nhiều loại việc không ghi mã cửa hàng, lọc sẽ bỏ sót mà không báo.
- Tải ra file: xuất dữ liệu cần quyền riêng và xác thực lại ([03, F-14](../03-chong-gian-lan-pha-hoai.md)).
- Ghi thêm việc chưa có nhật ký. Riêng **đăng nhập** [03, mục 3](../03-chong-gian-lan-pha-hoai.md) yêu cầu phải ghi, nhưng chưa thấy trong nhật ký của quán. Đây là việc riêng, màn hình không được ngụ ý là đã có.
- Báo "nhật ký còn nguyên vẹn": người sửa được database sửa được cả hàm kiểm tra. Việc đối chiếu do chương trình riêng làm (RSK-1).

## Quy tắc
1. **Chỉ chủ quán**, đã qua hai lớp. Vai trò riêng không bật được quyền này. Đại lý đang được cho xem để hỗ trợ cũng không thấy.
2. Chỉ đọc. Không có đường sửa, xóa, ẩn hay đánh dấu một dòng.
3. Máy chủ có **danh mục loại việc**, mỗi loại thuộc một nhóm, và **danh sách trường được phép trả ra** dùng chung cho mọi loại. Loại nào có trường cần giấu thì khai thêm. Trường ngoài danh sách không ra khỏi máy chủ.
4. Loại việc chưa có trong danh mục **vẫn hiện**, với tên "Việc khác", giờ và người làm. Không được lặng lẽ bỏ qua một dòng.
5. Người làm hiện theo tên trong quán, kể cả người đã ngừng. Người không thuộc quán hiện là **Ngoài quán** (Omnistock hoặc đại lý), không lộ email của họ.
6. Khách và nhà cung cấp không có tên trong nhật ký, vì nhật ký không xóa được. Màn hình ghi "một khách"; không đi tìm tên để ghép vào.
7. Lý do tạm khóa quán, ghi chú gói cước do người vận hành viết thì không trả ra; chỉ hiện việc và ngày.
8. Xếp mới nhất trước, theo số thứ tự của chuỗi. Ngày lọc là ngày theo giờ Việt Nam lúc ghi, **không phải ngày kinh doanh**; màn hình ghi rõ điều này.

### Nhóm việc

| Nhóm | Ví dụ |
|---|---|
| Tiền và ca | Mở, đóng ca, chi tiền, duyệt hoàn, cọc, làm tròn |
| Đơn và giảm giá | Hủy món, giảm giá, chuyển bàn, đơn web, in lại |
| Thực đơn và giá | Tạo, sửa món, giá theo cửa hàng, theo kênh, báo hết |
| Kho và nhập hàng | Phiếu kho, định lượng, nhà cung cấp, trả nợ |
| Khách và ưu đãi | Hạn mức nợ, điểm, voucher, xóa thông tin khách |
| Nhân viên và quyền | Mời, đổi quyền, ngừng, vai trò riêng, hoa hồng |
| Thiết lập | Mức thiết lập, cửa hàng, mẫu in, logo, lý do |
| Hỗ trợ và gói cước | Mở, tắt quyền xem của đại lý, gói cước, tạm khóa |

## Luồng chính
1. Chủ quán vào **Quản lý → Nhật ký**. Mặc định là 7 ngày gần nhất, mọi nhóm, mọi người.
2. Mỗi dòng: giờ, việc, người làm. Ví dụ: "Sửa món: Phở bò", dưới là "Giá: 45.000 ₫ → 50.000 ₫", cột bên là "Lan".
3. Lọc theo ngày, người, nhóm. Bộ lọc nằm trên địa chỉ trang.
4. Bấm một dòng để xem từng trường trước và sau. Việc gắn với đơn thì có nút **Mở đơn**.
5. Cuối danh sách có nút tải dòng cũ hơn, mỗi lần 50 dòng.

## Tiêu chí chấp nhận
- AC1. Chủ quán đổi giá một món → dòng đầu nhật ký nêu đúng người, giờ, giá cũ và giá mới.
- AC2. Quản lý, thu ngân, phục vụ, bếp, kho, tài xế, vai trò riêng bật mọi quyền → 403. Mục Nhật ký không hiện trong menu của họ.
- AC3. Chủ quán mới qua mật khẩu → 403 `SECOND_FACTOR_REQUIRED`.
- AC4. Chủ quán A gửi `X-Tenant-ID` của quán B → 403; không lần gọi nào trả dòng của quán khác.
- AC5. Đại lý đang được cho xem → 403.
- AC6. 120 dòng, xem thêm hai lần → đủ 120, không trùng, không sót, kể cả khi có dòng mới ghi xen giữa.
- AC7. Lọc người và nhóm cùng lúc → chỉ dòng khớp cả hai. Việc ghi lúc 23:59 và 00:01 giờ Việt Nam nằm ở hai ngày khác nhau.
- AC8. Dòng có loại việc lạ → hiện "Việc khác", có giờ và người; máy chủ không trả nội dung.
- AC9. Trường không có trong danh mục (gồm lý do ở quy tắc 7, email người ngoài quán) → không có trong phản hồi API.
- AC10. Khách đã xóa thông tin → không dòng nào hiện tên hay số điện thoại của họ.
- AC11. Mọi loại việc mà code đang ghi đều có trong danh mục, và mỗi loại có câu tiếng Việt trên màn hình. Test tìm các lời gọi ghi nhật ký trong code; loại có tên ghép lúc chạy (`…_CREATED`, `CUSTOMER_DEBT_…`) thì liệt kê đủ trong test.
- AC12. Gọi API bằng POST, PUT, DELETE → 405. Role ứng dụng `UPDATE`, `DELETE` bảng nhật ký → bị database từ chối.
- AC13. Khoảng ngày quá 93 ngày → 400, có câu nói rõ giới hạn.
- AC14. Quán có 500.000 dòng, mỗi kiểu lọc: p95 dưới 300 ms trên máy dev, và số câu lệnh không tăng theo số dòng.

## Ca lỗi
- Mất mạng khi xem thêm: giữ các dòng đang có, cho thử lại.
- Không có dòng nào khớp: nói rõ do bộ lọc, có nút bỏ lọc.
- Dữ liệu cũ thiếu trường mới: hiện phần có, không báo lỗi cả trang.
- Món, cửa hàng đã đổi tên: hiện tên **lúc đó** nếu nhật ký có ghi, không thay bằng tên hiện tại.

## Lạm dụng
- **Nhân viên, quản lý** muốn biết mình có bị để ý không: không thấy màn này. Kết luận cảnh báo cũng chỉ chủ quán đọc được ở đây.
- **Chủ quán dùng nhật ký để dò người gửi báo tin:** hiện báo tin không ghi vào nhật ký. Có test giữ điều này, vì người gửi được hứa không hiện tên ([RSK-2](RSK-2-canh-bao-va-bao-tin.md), quy tắc 8).
- **Khách:** không có đường nào tới API này.
- **Đại lý, tenant khác:** AC4, AC5.
- **Chủ quán sửa dấu vết của chính mình:** không có đường sửa; việc của chủ quán cũng hiện như mọi người, để đồng chủ quán thấy.
- **Đếm mù:** nhật ký chỉ có số tiền máy tính **sau khi** đóng ca, và thu ngân không xem được.

## Dữ liệu và API
- `GET /api/v1/audit-entries?from=&to=&actor=&group=&before=` → `{ entries: [{ seq, at, actorName?, action, subject?, storeName?, order?: { id, storeId }, changes: [{ field, of?, from?, to? }] }], next? }`. `before` là số thứ tự, 50 dòng một lần.
- Đọc bảng nằm trong module `audit`, qua một hàm đọc công khai. Endpoint và danh mục nằm ở module `risk`, vì `tenancy` đã dùng `audit`; để `audit` hỏi ngược lại `tenancy` sẽ thành vòng.
- Tên người lấy qua `StaffDirectory`. Cửa hàng của đơn hỏi module `ordering`, vì dòng nhật ký về đơn không ghi cửa hàng.
- Không trả tên đơn: đơn mang đi có thể mang tên khách (quy tắc 6).
- Migration chỉ thêm hai chỉ mục: `(tenant_id, actor_id, seq)` và `(tenant_id, occurred_at, seq)` (`V89`). Không đổi bảng, trigger, quyền hay cách tính băm. Lọc theo nhóm đã đo ở 500.000 dòng: p95 46 ms, không cần thêm chỉ mục theo `action`.
- Câu tiếng Việt của từng loại việc nằm ở web.

## Dữ liệu cá nhân và pháp lý
Hiện việc làm của nhân viên cho chủ quán. Không thu thập thêm gì. Quán phải báo cho nhân viên biết trước khi dùng, như [03, mục 5](../03-chong-gian-lan-pha-hoai.md#5-giới-hạn-cần-nói-rõ-với-khách-hàng). Nhật ký lời mời có email của người được mời, và không xóa được. Thời hạn giữ nhật ký: **chưa xác minh**, hỏi cùng L1.

## Phát hành
Hai chỉ mục mới khóa việc ghi nhật ký trong lúc tạo; bảng còn nhỏ nên chạy thẳng, bảng lớn thì tạo `CONCURRENTLY` lúc vắng. Lùi bản được: bản cũ không dùng hai chỉ mục này. Cùng PR: bảng quyền ở [08](../08-nghiep-vu-chuan.md) và `rights.ts` thêm một dòng, bài hướng dẫn có ảnh, kết quả ở `docs/kiem-thu/`, sửa câu "chưa có màn hình" ở [PRN-3](PRN-3-tuy-chinh-mau-in.md).

## Câu hỏi còn mở
1. Quản lý có được xem một phần không? **Giả định: không.** Nhật ký có cả việc của chính quản lý và kết luận cảnh báo về họ. Mở thêm sau dễ hơn thu lại.
2. Mặc định 7 ngày và tối đa 93 ngày một lần lọc là giả định, chỉnh theo quán thật.

## Khác bản đã duyệt
- **Danh sách trường dùng chung** thay cho một danh sách riêng mỗi loại việc. Mặc định vẫn là chặn; danh sách ngắn hơn thì người review đọc hết được.
- **93 ngày** thay cho 92, để khớp ba tháng dài nhất mà ô chọn ngày cho chọn.
- **Không trả `actorId`, tên đơn**: màn hình không cần, trả ra chỉ thêm chỗ lộ.
