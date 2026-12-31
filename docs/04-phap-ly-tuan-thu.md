# 04. Pháp lý và tuân thủ

> Tra cứu ngày 22/12/2026, chủ yếu từ **bài tóm tắt và bản chép lại**, chưa đối chiếu Công báo. Đây là đầu vào cho thiết kế, không phải tư vấn pháp lý. Luật sư và kế toán thuế phải xác nhận mục 6 trước khi mở bán.
>
> Độ tin cậy: 🟢 đọc được nguyên văn điều luật (bản chép lại) · 🟡 nguồn thứ cấp · 🔴 chưa xác minh.

## 1. Văn bản chính

| Lĩnh vực | Văn bản | Hiệu lực |
|---|---|---|
| Thương mại điện tử | Luật 122/2025/QH15; Nghị định 248/2026/NĐ-CP | 1/7/2026 |
| Hóa đơn điện tử | Nghị định 254/2026/NĐ-CP; Thông tư 91/2026/TT-BTC (thay cơ chế của NĐ 123/2020) | 1/7/2026 |
| Quản lý thuế | Luật 108/2025/QH15; Nghị quyết 198/2025/QH15 bỏ thuế khoán | Bỏ khoán từ 1/1/2026 |
| Thuế hộ kinh doanh | Nghị định 68/2026/NĐ-CP | 2026 |
| Sàn khấu trừ thuế | Nghị định 117/2025/NĐ-CP | 1/7/2025 |
| Dữ liệu cá nhân | Luật 91/2025/QH15; Nghị định 356/2025/NĐ-CP | 1/1/2026 |
| Xử phạt hóa đơn | Nghị định 125/2020, sửa đổi bởi 310/2025/NĐ-CP | 🟡 |

## 2. Omnistock là ai theo Luật Thương mại điện tử?

Đây là câu hỏi pháp lý ảnh hưởng nhiều nhất tới thiết kế.

| Cách làm sản phẩm | Vai trò có khả năng áp dụng | Hệ quả |
|---|---|---|
| Mỗi tenant có trang/Mini App riêng, tên riêng, tự bán | Tenant là chủ **nền tảng kinh doanh trực tiếp** (Điều 3.3); Omnistock cung cấp công nghệ | Tenant phải **thông báo** với cơ quan nhà nước trước khi hoạt động nếu có đặt hàng trực tuyến (Điều 14.1, có ngoại lệ ở 14.3) 🟢 |
| Một trang hoặc app chung nơi nhiều chủ mở gian hàng | Omnistock là chủ **nền tảng trung gian** (Điều 3.4) | Phải là pháp nhân, **đăng ký** trước khi hoạt động (Điều 14.2) và gánh toàn bộ Điều 17 🟢 |

**Khuyến nghị:** Omnistock đi theo hàng đầu tiên ở P1–P5. Không làm trang "khám phá quán gần bạn" hay Mini App gom nhiều chủ cho tới khi sẵn sàng tuân thủ Điều 17. Cần luật sư xác nhận trường hợp mọi tenant dùng chung tên miền dạng `quan-a.omnistock.vn`.

Yêu cầu đưa vào sản phẩm 🟢:

- Trang đặt hàng có đủ thông tin người bán, hàng hóa, giấy phép với ngành có điều kiện; khách xem lại và sửa được đơn trước khi xác nhận (Điều 12, 16).
- Giữ dữ liệu hàng hóa ít nhất **1 năm** từ khi đăng, dữ liệu hợp đồng ít nhất **3 năm** (Điều 16). Doanh nghiệp nhỏ, siêu nhỏ và hộ kinh doanh được giữ 1 năm trong thời gian đầu; hệ thống dùng chung mức 3 năm cho đơn giản.
- Nhận lại hàng không đúng mô tả; công cụ thu hồi hàng lỗi và báo trực tiếp người mua.
- Gỡ nội dung vi phạm trong **24 giờ** khi có yêu cầu của cơ quan có thẩm quyền 🟡.
- Nếu sau này là nền tảng trung gian: xác thực điện tử danh tính người bán trước khi cho bán, duyệt nội dung trước khi hiển thị, báo trước 5 ngày khi khóa gian hàng, cho người bán tải dữ liệu 3 năm (Điều 17).

## 3. Hóa đơn và thuế

- Hộ, cá nhân kinh doanh có doanh thu trên **1 tỷ đồng/năm**, cộng mọi kênh và địa điểm, phải dùng hóa đơn điện tử có mã hoặc khởi tạo từ máy tính tiền. Vượt ngưỡng trong năm thì đăng ký trong 30 ngày sau kỳ tính thuế 🟡.
- Bán lẻ và ăn uống trực tiếp cho người tiêu dùng thuộc nhóm dùng hóa đơn từ máy tính tiền; nếu đã đăng ký loại hóa đơn điện tử khác cho việc bán này thì không bắt buộc 🟡.
- Hóa đơn có mã: gửi dữ liệu **cuối ngày**. Khách không cung cấp thông tin thì ghi "Bán cho người tiêu dùng"; phương thức thanh toán là trường bắt buộc 🟡.
- Hóa đơn máy tính tiền bị sai: lập **hóa đơn thay thế** 🟡.
- Không lập hóa đơn có thể bị phạt tới 80 triệu đồng tùy số lượng 🟡.
- Sàn có chức năng thanh toán khấu trừ và nộp thay thuế cho hộ, cá nhân; phần này người bán không khai lại 🟡. Người bán trên sàn vẫn cần hóa đơn, tự lập hoặc ủy quyền cho sàn.

- Mã số thuế: 10 số, hoặc 13 số viết dạng 10-3; hộ, cá nhân dùng số định danh cá nhân (Thông tư 90/2026/TT-BTC Điều 5, theo [Kế toán Thiên Ưng](https://ketoanthienung.net/cau-truc-ma-so-thue.htm)) 🟡. Độ dài 12 số của số định danh khi ghi trên hóa đơn: **chưa xác minh**.
- Ký hiệu hóa đơn điện tử có 7 ký tự như `1C26TAA`, số hóa đơn tối đa 8 chữ số và đánh lại mỗi năm (Thông tư 91/2026/TT-BTC, Nghị định 254/2026/NĐ-CP, theo [MeInvoice](https://www.meinvoice.vn/tin-tuc/12961/mau-so-hoa-don-va-ky-hieu-hoa-don-dien-tu/)) 🟡. Chưa đối chiếu với văn bản gốc.
- Người mua là cá nhân cần ghi những gì, giữ thông tin người mua bao lâu: **chưa xác minh**.

**Tác động tới thiết kế**

- Kết nối qua nhà cung cấp hóa đơn điện tử được công nhận, có lớp trung gian để đổi nhà cung cấp. Không tự kết nối cơ quan thuế.
- Đơn sàn lưu riêng `thuế đã khấu trừ` và `ai lập hóa đơn`, để không khai hai lần và không xuất hóa đơn hai lần.
- Thuế suất là dữ liệu có ngày hiệu lực, không viết cứng trong code.
- Ngưỡng 1 tỷ đồng: tự cộng doanh thu mọi kênh và nhắc chủ quán khi đạt 80%.
- Ngưỡng không chịu thuế của hộ kinh doanh: các nguồn mâu thuẫn (200 triệu, 500 triệu, 1 tỷ). **Không** đưa số nào vào sản phẩm cho tới khi kế toán xác nhận 🔴.

## 4. Dữ liệu cá nhân

**Vai trò:** tenant là bên kiểm soát dữ liệu khách của họ, Omnistock là bên xử lý. Với tài khoản chủ quán, nhân viên và partner, Omnistock là bên kiểm soát.

- Hộ kinh doanh và doanh nghiệp siêu nhỏ được miễn hồ sơ đánh giá tác động (Điều 38). **Miễn trừ không áp dụng cho đơn vị cung cấp dịch vụ xử lý dữ liệu cá nhân, nên Omnistock nhiều khả năng không được miễn** dù là công ty nhỏ hay khởi nghiệp 🟢.
- Nộp hồ sơ đánh giá tác động trong **60 ngày** từ ngày đầu xử lý dữ liệu (Điều 21) 🟢.
- Báo cơ quan chuyên trách trong **72 giờ** từ khi phát hiện vi phạm có thể gây hại; bên xử lý báo ngay cho bên kiểm soát (Điều 23) 🟢.
- Mức phạt tối đa (Điều 8) 🟢: mua bán dữ liệu tới 10 lần khoản thu được; vi phạm chuyển dữ liệu xuyên biên giới tới 5% doanh thu năm trước; vi phạm khác tới 3 tỷ đồng.

**Tác động tới thiết kế**

- Đồng ý được lưu theo từng mục đích, có phiên bản văn bản và thời điểm. Giao đơn và quảng cáo là hai mục đích riêng, không đánh dấu sẵn.
- Khách tự xem, sửa, xóa dữ liệu. Xóa nghĩa là ẩn danh hồ sơ, vẫn giữ chứng từ mà luật bắt lưu.
- Lưu dữ liệu và bản sao lưu trong nước. Lưu ý: CDN, dịch vụ email, kho sao lưu nước ngoài và API AI đều có thể tạo ra chuyển dữ liệu xuyên biên giới. Cần liệt kê hết và lập hồ sơ nếu dùng.
- Hợp đồng với tenant và partner có phụ lục xử lý dữ liệu.

## 5. Thanh toán

Omnistock không nhận, giữ hay chia tiền bán hàng của tenant. Tiền vào thẳng tài khoản cửa hàng qua ngân hàng hoặc đơn vị trung gian thanh toán có giấy phép. Omnistock chỉ thu phí thuê bao. Không lưu số thẻ. (Dựa trên hiểu biết chung về quy định thanh toán không dùng tiền mặt, chưa tra lại văn bản 🔴.)

## 6. Việc phải xác nhận trước khi mở bán

| # | Câu hỏi | Người trả lời | Chặn |
|---|---|---|---|
| L1 | Trang tenant dưới tên miền con là kinh doanh trực tiếp hay trung gian? | Luật sư | P2 |
| L2 | Thủ tục thông báo với Bộ Công Thương cho tenant; Omnistock có được làm thay không? | Luật sư | P2 |
| L3 | Thời điểm lập hóa đơn với quán ăn trả sau, giao hàng, đặt cọc (Điều 9 NĐ 254) | Kế toán thuế | P1 |
| L4 | Xử lý hóa đơn khi khách trả hàng (chưa tìm thấy trong nguồn đã đọc) | Kế toán thuế | P1 |
| L5 | Ngưỡng doanh thu không chịu thuế và thuế suất hiện hành | Kế toán thuế | P1 |
| L6 | Điều kiện đối với nhà cung cấp phần mềm bán hàng có kết nối hóa đơn | Nhà cung cấp hóa đơn | P1 |
| L7 | Hồ sơ đánh giá tác động dữ liệu; danh sách bên nhận ở nước ngoài | Luật sư | Trước khi có khách thật, nộp trong 60 ngày |
| L8 | Mô hình không giữ tiền có cần giấy phép nào không? | Luật sư | P1 |
| L9 | Quán nhập danh sách khách có sẵn vào Omnistock: cần xin đồng ý lại hay chỉ thông báo? | Luật sư | P2 |
| L10 | Hồ sơ khách (địa chỉ, ngày sinh, ghi chú), điện thoại nhân viên, ghi chú của đại lý về chủ quán: căn cứ xử lý, thời hạn giữ, người được ghi có quyền xem không? | Luật sư | Trước khi có khách thật |
| L11 | Hiện logo Shopee, ShopeeFood, Lazada, Zalo, Facebook, TikTok, GrabFood trong trang quản trị để chỉ đơn tới từ đâu: xin phép hãng nào, bằng cách nào? Điều kiện đã tìm được: `apps/admin/src/assets/logo-kenh/NGUON.md` | Từng hãng, luật sư | Trước khi phát hành |
| L12 | Thông tin người mua trên yêu cầu xuất hóa đơn giữ bao lâu? Khách đòi xóa thì phần đã ghi số có phải giữ không? (đang giữ) | Kế toán thuế, luật sư | Trước khi có khách thật |

## 7. Nguồn

- Luật TMĐT: [bản chép lại, Kế toán Anpha](https://ketoananpha.vn/luat-thuong-mai-dien-tu), [Bộ Công Thương về NĐ 248/2026](https://moit.gov.vn/tin-tuc/bo-cong-thuong-pho-bien-luat-thuong-mai-dien-tu-va-nghi-dinh-so-248-2026-nd-cp.html), [Báo Lào Cai](https://baolaocai.vn/tu-hom-nay-172026-ban-hang-online-khong-the-an-danh-nguoi-ban-can-lam-gi-post902924.html). Mốc 24 giờ lấy từ phần tóm tắt kết quả tìm kiếm, chưa mở được văn bản.
- Hóa đơn: [Crowe Vietnam](https://www.crowe.com/vn/vi-vn/news/e-invoices-and-electronic-documents-from-1-july-2026), [MISA hỏi đáp](https://helpact.misa.vn/?p=87015), [Doanh nhân & Pháp luật](https://doanhnhan.baophapluat.vn/ap-dung-hoa-don-dien-tu-voi-ho-kinh-doanh-tu-ngay-1-7-2026-phan-dinh-ro-truong-hop-bat-buoc-va-mien-tru.md), [VCCI về mức phạt](https://www.vcci.com.vn/tin-tuc/phat-den-80-trieu-dong-vi-khong-lap-hoa-don-doanh-nghiep-nen-lam-gi)
- Thuế: [einvoice.vn](https://einvoice.vn/tin-tuc/thue-ho-kinh-doanh-2026), [Luật Minh Khuê, NĐ 117/2025](https://luatminhkhue.vn/van-ban/nghi-dinh-117-2025-nd-cp.aspx)
- Dữ liệu cá nhân: [Điều 8](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-8), [Điều 21](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-21), [Điều 23](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-23), [Điều 38](https://hethongphapluat.com/luat-bao-ve-du-lieu-ca-nhan-2025/dieu-38)
