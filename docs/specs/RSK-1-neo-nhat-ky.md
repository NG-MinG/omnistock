# RSK-1: Neo nhật ký ra kho không xóa được

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án 24/12/2026, chờ người trong đội review · **Mức rủi ro:** Đỏ · **Người duyệt:** AI (ủy quyền)

## Vấn đề
Mỗi dòng nhật ký chứa băm của dòng trước, nên sửa hay xóa ở giữa là đứt chuỗi. Nhưng người có toàn quyền database xóa được các dòng **cuối**, hoặc sửa rồi tính lại cả chuỗi cho khớp. Khi đó `audit_verify()` vẫn báo tốt. Người đó có thể là nhân viên vận hành, hoặc kẻ chiếm được máy chủ.

## Phạm vi
**Làm:** mỗi giờ chép (quán, số dòng cuối, băm) ra một kho S3 có Object Lock; một chương trình riêng đối chiếu nhật ký với các bản đã chép và báo sai lệch.

**Không làm:** chép cả nội dung nhật ký; khôi phục dòng đã mất (việc của sao lưu); gửi cảnh báo ra ngoài (chờ kênh vận hành, [10, mục 7](../10-devops.md#7-còn-thiếu-để-lên-production)); màn hình cho chủ quán.

## Quy tắc
1. Mỗi giờ ghi **một tệp mới**, kể cả khi không quán nào có dòng mới: thiếu tệp nghĩa là việc neo đã dừng.
2. Tệp chứa quán nào có dòng cuối đổi so với lần neo thành công trước của máy đó. Sau khi khởi động lại thì ghi đủ mọi quán. Hai máy ứng dụng cùng neo thì thừa tệp, không sai.
3. Khóa kiểu **COMPLIANCE**: không ai xóa hay rút ngắn được trước hạn, kể cả chủ tài khoản kho. Hạn mặc định 400 ngày.
4. Kho neo dùng **tài khoản khác** với kho ảnh và với người giữ database. Khóa của ứng dụng chỉ cần quyền ghi; khóa của chương trình đối chiếu chỉ cần quyền đọc.
5. Tệp không có tên quán, tên người hay nội dung nhật ký, chỉ có mã quán, số thứ tự và băm.
6. Neo hỏng không được làm hỏng việc bán hàng: ghi log lỗi rồi thử lại giờ sau. Không gọi mạng trong transaction.
7. Chương trình đối chiếu **tự tính lại băm**, không gọi hàm trong database, vì kẻ sửa database sửa được cả hàm.
8. Object Lock không cấm ghi đè bằng phiên bản mới hay đặt dấu xóa che bản cũ. Vì vậy phải đọc **mọi phiên bản**; tên tệp nào có hơn một phiên bản hoặc có dấu xóa đều là bất thường.
9. Đối chiếu thoát 0 khi khớp, 2 khi chưa kiểm được (mất mạng, sai khóa), 1 khi có một trong các sai lệch:

| Mã | Nghĩa |
|---|---|
| `CHAIN_BROKEN` | Băm, băm trước hoặc số thứ tự không khớp |
| `ANCHOR_MISMATCH` | Dòng đã neo nay có băm khác: chuỗi bị tính lại |
| `ROWS_MISSING` | Đã neo tới số cao hơn số đang có: mất dòng cuối, hoặc mất cả quán |
| `NOT_ANCHORED` | Có dòng cũ hơn lần neo mới nhất mà chưa được neo |
| `ANCHOR_TAMPERED` | Tệp neo có nhiều phiên bản, dấu xóa, không đọc được, hoặc hai tệp nói khác nhau |
| `ANCHOR_STALE` | Chưa có tệp nào, hoặc tệp mới nhất quá 3 giờ |
| `ANCHOR_UNLOCKED` | Tệp mới nhất không bị khóa COMPLIANCE |

10. Khôi phục database từ bản sao lưu cũng làm mất dòng cuối, và các tệp neo cũ không xóa được. Sau khi khôi phục có biên bản, chạy đối chiếu với `--from=<giờ khôi phục>` để bỏ qua các tệp cũ hơn; kết quả ghi rõ đã bỏ qua bao nhiêu tệp.

## Tiêu chí chấp nhận
- AC1. Neo rồi đối chiếu ngay → không lỗi. Không có dòng mới → vẫn có tệp mới, danh sách trống.
- AC2. Xóa dòng cuối; xóa cả nhật ký của một quán → `ROWS_MISSING`.
- AC3. Sửa một dòng rồi tính lại cả chuỗi → `audit_verify()` không thấy, đối chiếu báo `ANCHOR_MISMATCH`.
- AC4. Sửa một dòng, không tính lại → `CHAIN_BROKEN`, kể cả khi hàm băm trong database đã bị thay.
- AC5. Thêm dòng sau lần neo → không lỗi; dòng đó cũ hơn lần neo mới nhất mà chưa neo → `NOT_ANCHORED`.
- AC6. Xóa tệp neo → kho từ chối, kể cả bằng tài khoản gốc. Ghi đè, đặt dấu xóa → `ANCHOR_TAMPERED`, và bản gốc vẫn được dùng để đối chiếu.
- AC7. Không có tệp, tệp quá cũ → `ANCHOR_STALE`.
- AC8. Kho hỏng → lần neo đó hỏng, lần sau vẫn ghi đủ phần còn thiếu; bán hàng không bị ảnh hưởng.
- AC9. Role ứng dụng lấy được danh sách băm cuối nhưng vẫn không đọc được nhật ký của quán khác.
- AC10. Khóa kho không xuất hiện trong log.

## Lạm dụng
- **Người có toàn quyền database:** bị phát hiện với mọi dòng đã neo. **Còn hở tối đa 1 giờ**: dòng ghi sau lần neo gần nhất mà bị sửa ngay thì không thấy.
- **Người chiếm máy ứng dụng:** ngừng neo thì `ANCHOR_STALE`; ghi tệp giả thì mâu thuẫn với tệp cũ. Từ lúc bị chiếm trở đi, dòng nhật ký mới có thể là giả ngay từ đầu; neo không chống được điều này.
- **Đóng băng danh sách trả ra để giấu dòng mới:** `NOT_ANCHORED`.
- **Người có cả database lẫn kho neo:** COMPLIANCE vẫn chặn xóa bản cũ.
- **Người có cả máy chạy đối chiếu:** làm nó báo tốt giả được. Production phải chạy đối chiếu ở máy khác, do người khác giữ.
- **Nhân viên quán, khách, partner, tenant khác:** không có đường vào.

## Dữ liệu và API
Migration V22: hàm `audit_heads()` (`SECURITY DEFINER`) chỉ trả mã quán, số cuối, băm; policy cho role sở hữu schema đọc `audit_log` và `tenant` để hàm này chạy được. Không đổi bảng, không có API mới.

Tệp: `anchors/<năm>/<tháng>/<ngày>/<giờ>-<uuid>.json`, nội dung `{"heads":[{"tenant","seq","hash"}]}`. Giờ neo lấy theo đồng hồ của kho, không theo nội dung tệp.

## Dữ liệu cá nhân và pháp lý
Không có dữ liệu cá nhân. Hạn 400 ngày là lựa chọn kỹ thuật; luật có đòi giữ lâu hơn không: **chưa xác minh**.

## Phát hành
Cần có kho neo **trước** khi lên bản này, vì thiếu cấu hình thì ứng dụng không khởi động. Nhật ký trước lần neo đầu tiên không được bảo vệ. Lùi lại: chạy bản cũ, các tệp đã neo vẫn còn.

## Câu hỏi còn mở
- Nhà cung cấp kho ở Việt Nam có Object Lock kiểu COMPLIANCE hay không: **chưa xác minh**, phải thử thật trước khi ký.
