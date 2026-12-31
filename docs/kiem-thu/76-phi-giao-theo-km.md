# 76. Phí giao theo km

**Ngày thử:** 28 và 29/12/2026, máy dev, PostgreSQL thật, bản đồ giả, rồi **TrackAsia thật** · **Đặc tả:** [ORD-5](../specs/ORD-5-phi-giao-theo-km.md) · **Cách dùng:** [hướng dẫn 19, mục 7](../huong-dan/19-dat-hang-qua-web.md#7-phí-giao-theo-km) · **Kết luận: đạt trên máy dev, chưa bật cho quán: chưa đo 50 địa chỉ, mức Đỏ nên chờ người đọc từng dòng**

| Tiêu chí | Cách thử | Kết quả |
|---|---|---|
| AC1. Cài đặt sai, thiếu quyền, hai người cùng sửa | `DistanceFeeIT`, bài trình duyệt | Đạt |
| AC2, AC3. Đúng bậc tới từng mét, miễn phí trong N km | 3.000 m và 3.001 m, 8.000 m và 8.001 m, 5.000 m và 5.001 m | Đạt |
| AC4, AC5, AC6. Phiếu báo phí bị sửa, của nơi khác, máy khác, hết hạn; quán đổi phí, đổi vị trí | `DistanceFeeIT` | Đạt |
| AC7, AC7b. Bản đồ hỏng thì sang khu vực; quá xa thì từ chối | `DistanceFeeIT`, `web-shop.spec.ts` | Đạt |
| AC8. Gửi lại không tạo đơn thứ hai | `DistanceFeeIT` | Đạt |
| AC9. Trần lượt hỏi mỗi ngày, 20 yêu cầu cùng lúc | `DistanceFeeIT`, `MapGuardTest` | Đạt |
| AC10. Không gọi mạng trong transaction | Đếm kết nối đang mở lúc bản đồ nhận câu hỏi | Đạt |
| AC11, AC12. Không lộ địa chỉ, xóa sau 30 ngày | `DistanceFeeIT` | Đạt |
| AC13. Dùng trên điện thoại, trợ năng | Ảnh ở ba cỡ, axe, không kéo ngang; bài trình duyệt ở 360 px | Đạt; chưa thử với trình đọc màn hình thật |
| Hỏi dồn dập từ một máy, một mạng | `RequestLimitIT` | Đạt |

Cả dự án: 89 test nhanh, 866 test trên PostgreSQL, 606 ảnh màn hình. Lượt chạy trình duyệt đủ bộ: 343/344; bài đỏ là đặt bàn, do câu tìm trúng cả thông báo vừa hiện. Đã siết câu tìm, chạy lại riêng hai bộ đặt bàn và đặt hàng: 20/20.

**Sửa trong lúc thử:** câu "Tìm rồi chọn một địa chỉ gợi ý" vẫn còn khi khách đã gõ lại; khung gợi ý tràn khỏi màn hình điện thoại.

## Đã hỏi TrackAsia thật
Bằng khóa công khai trong tài liệu của họ và địa chỉ công cộng: tìm địa chỉ, lấy tọa độ, đo đường xe máy đều trả lời đúng dạng mà code đọc, mất 0,3–1,6 giây, lượt đầu 4,0 giây.

Ngày 29/12/2026, bằng khóa của Omnistock: chủ quán đặt vị trí và bậc phí, khách chọn địa chỉ, gửi đơn, quán thấy đúng số km và tổng tiền, trên máy tính và điện thoại. Mỗi lượt 0,2–0,6 giây. Thử 7 nơi ở Hà Nội, quá xa thì bị từ chối.

**Lỗi chỉ lộ với bản đồ thật, đã sửa:** tìm "Sân bay Nội Bài" ra năm dòng giống hệt "Xã Nội Bài, Thành phố Hà Nội", vì địa chỉ của TrackAsia không kèm tên địa điểm. Nay tên đứng trước địa chỉ, ở gợi ý lẫn trên đơn, và bỏ dòng trùng. Bản đồ giả đã có hai nơi chung một địa chỉ để giữ lỗi này không quay lại: `DistanceFeeIT` 15/15, `web-shop.spec.ts` 12/12.

## Còn lại
- Gợi ý theo tên có thể sai nơi: "Bến xe Mỹ Đình" ra "Bến xe bus" ở Đường Phạm Hùng trước. Tìm bằng số nhà, tên đường chắc hơn.
- Chưa đo 50 địa chỉ thật để biết tỷ lệ tìm đúng và lệch bao nhiêu mét.
- Lượt hỏi đầu có thể quá 3 giây, khi đó khách phải chọn khu vực. Chưa gặp lại khi dùng khóa thật.
- Người cố tình có thể dùng hết lượt hỏi của một cửa hàng trong ngày. Khi đó khách chọn khu vực; đơn ghi "chưa đo được quãng đường" để quán xem lại trước khi nhận.
- Gửi địa chỉ khách cho TrackAsia, kể cả máy chủ đặt ở đâu: **chưa xác minh**, cần luật sư.
- `make scan` chưa chạy trong lượt này.
