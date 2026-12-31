# Phần 22: Bảo vệ nhật ký

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL và kho Object Lock local (Versity S3 Gateway) · **Đặc tả:** [RSK-1](../specs/RSK-1-neo-nhat-ky.md) · **Kết luận: đạt, mức Đỏ, chưa có người đọc từng dòng**

## Quy trình đã thử
Mở ba quán → ứng dụng tự neo → chép database ra bản sao → phá bản sao theo ba cách bằng tài khoản toàn quyền → đối chiếu với kho neo → thử xóa tệp neo.

## Kết quả từng bước
Chạy lại: bật API bằng `OMNISTOCK_AUDIT_ANCHOR_CRON='*/5 * * * * *' make run`, rồi `node infra/local/acceptance/20-neo-nhat-ky.ts`

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Tệp neo có mã quán, không có tên quán | [true,false] | [true,false] | Đạt |
| 2 | Chưa ai phá: đối chiếu đạt | 0 | 0 | Đạt |
| 3 | Xóa dòng cuối, tính lại cả chuỗi: kiểm trong database vẫn báo tốt | 0 | 0 | Đạt |
| 4 | Đối chiếu với kho neo: không đạt | 1 | 1 | Đạt |
| 5 | Quán mất dòng cuối | ["ROWS_MISSING"] | ["ROWS_MISSING"] | Đạt |
| 6 | Quán bị tính lại cả chuỗi | ["ANCHOR_MISMATCH"] | ["ANCHOR_MISMATCH"] | Đạt |
| 7 | Quán bị sửa một dòng | ["CHAIN_BROKEN"] | ["CHAIN_BROKEN"] | Đạt |
| 8 | Không vào được database: báo chưa kiểm được, không báo bị sửa | 2 | 2 | Đạt |
| 9 | Xóa tệp neo bằng tài khoản gốc của kho | 403 | 403 | Đạt |
| 10 | Tệp vẫn còn nguyên | true | true | Đạt |
| 11 | Nhật ký máy dev không bị đụng tới | 0 | 0 | Đạt |

11/11 đạt. Đối chiếu 54.883 dòng nhật ký hết 2,3 giây trên máy dev.

Bước 3 là lý do phải có phần này: phép kiểm nằm trong database báo tốt dù nhật ký đã mất dòng và bị viết lại.

## Đối chiếu tiêu chí
Mọi test ở `AuditAnchorIT` (13 test).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Neo đều, kể cả khi không có gì mới | `everyHourLeavesAFile…`, bước 2 | Đạt |
| AC2 Mất dòng cuối, mất cả quán | `losingTheLastRows…`, bước 5 | Đạt |
| AC3 Tính lại cả chuỗi | `rewritingTheWholeChain…`, `aLaterAnchorDoesNotCoverUp…`, bước 3, 6 | Đạt |
| AC4 Sửa một dòng, hàm băm bị thay | `anEditIsNoticedEvenIf…`, bước 7 | Đạt |
| AC5 Dòng mới, dòng bị giấu | `onlyRowsOlderThan…` | Đạt |
| AC6 Xóa, ghi đè, che tệp neo | `anchorsCannotBeDeleted…`, `unreadableOrUnlocked…`, bước 9, 10 | Đạt |
| AC7 Ngừng neo | `silenceIsAProblem` | Đạt |
| AC8 Kho hỏng | `aBrokenVaultOnlyDelays…` | Đạt |
| AC9 Cách ly tenant | `theAppSeesOnlyHashes…` | Đạt |
| AC10 Khóa không vào log | `keysStayOutOfTheLog`, `aBrokenVaultOnlyDelays…` | Đạt |

## Phát hiện khi thử
- Chương trình đối chiếu in cả log gỡ lỗi của thư viện kho, hơn 1 MB mỗi lần. Đã tắt.
- Mất kết nối và nhật ký bị sửa cùng thoát mã 1. Đã tách thành 2 và 1.
- Kho từ chối tệp có khóa nếu thiếu mã kiểm tra nội dung. Đã thêm SHA-256.

## Chưa kiểm
- Kho của nhà cung cấp thật, khóa chỉ ghi và khóa chỉ đọc.
- Cron trên máy chủ: Ansible chưa chạy lần nào, máy dev không có công cụ kiểm cú pháp Ansible.
- Nhật ký hàng triệu dòng.
