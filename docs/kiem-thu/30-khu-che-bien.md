# Phần 30: Chia món về bếp, bar

**Ngày thử:** 24/12/2026, máy dev, PostgreSQL thật · **Đặc tả:** [DIN-3](../specs/DIN-3-khu-che-bien.md) · **Cách dùng:** [hướng dẫn 3, mục 4](../huong-dan/3-ban-tai-ban.md#bếp-và-bar-xem-riêng) · **Kết luận: đạt trên màn hình, chưa có người đọc lại, chưa in phiếu ra máy in từng khu**

## Quy trình đã thử
Quản lý điền nơi làm cho nhóm món → phục vụ gửi món → bếp và bar mỗi bên thấy món của mình → món chưa chia hiện ở cả hai → đổi nơi làm giữa giờ, món đã gửi ở yên chỗ cũ.

## Kết quả từng bước
Chạy lại: `node infra/local/acceptance/27-khu-che-bien.ts`.

| # | Việc kiểm | Phải là | Thực tế | Kết quả |
|---|---|---|---|---|
| 1 | Món nóng về Bếp | ["Bếp"] | ["Bếp"] | Đạt |
| 2 | Tên khu gõ thừa dấu cách vẫn là Bar | ["Bar"] | ["Bar"] | Đạt |
| 3 | Nhóm chưa chia: khu nào cũng thấy | [null] | [null] | Đạt |
| 4 | Combo toàn đồ pha: về Bar | ["Bar"] | ["Bar"] | Đạt |
| 5 | Combo cơm và nước: khu nào cũng thấy | [null] | [null] | Đạt |
| 6 | Phục vụ đổi khu | 403 | 403 | Đạt |
| 7 | Bếp đổi khu | 403 | 403 | Đạt |
| 8 | Tên khu dài 31 chữ | 400 VALIDATION_FAILED | 400 VALIDATION_FAILED | Đạt |
| 9 | Đổi tên khu: ly đã gửi ở lại Bar | ["Bar"] | ["Bar"] | Đạt |
| 10 | Ly gọi sau về khu mới | ["Quầy pha"] | ["Quầy pha"] | Đạt |
| 11 | Bỏ chia: ly sau hiện mọi khu | ["Quầy pha",null] | ["Quầy pha",null] | Đạt |
| 12 | Quán khác không thấy món của quán này | 0 | 0 | Đạt |

12/12 đạt.

## Đối chiếu tiêu chí
Test API ở `StationIT` (5 test); trình duyệt ở `station.spec.ts` (1 kịch bản, trên máy tính và điện thoại).

| Tiêu chí | Kiểm ở đâu | Kết quả |
|---|---|---|
| AC1 Món về đúng nơi | `eachLineCarries…`, bước 1, 2 | Đạt |
| AC2 Chưa chia thì khu nào cũng thấy | `eachLineCarries…`, bước 3, trình duyệt | Đạt |
| AC3 Đổi nơi làm, món đã gửi ở yên | `movingACategory…`, bước 9–11 | Đạt |
| AC4 Combo | `aComboFollows…`, bước 4, 5 | Đạt |
| AC5 Hủy một phần, tách bill | `cancellingPartOfALine…`; tách bill dùng chung đường tách dòng | Đạt |
| AC6 Một khu thì không có bộ lọc | Các màn Bếp khác ở `make preview`, xem bằng mắt | Đạt |
| AC7 Khu khác vẫn hiện số món chờ | Ảnh `bep-bar` ở `make preview`, xem bằng mắt | Đạt |
| AC8 Quyền | `onlyManagersChoose…`, bước 6, 7 (phục vụ, bếp) | Đạt |

## Còn thiếu
- In phiếu ra máy in của từng khu: chờ máy POS và máy in thật (P0-12).
- Combo có món ở hai khu chỉ có một dòng, một nơi bấm **Nấu xong** là xong cả combo. Cần hỏi quán thật xem có phải tách hai phiếu không.
