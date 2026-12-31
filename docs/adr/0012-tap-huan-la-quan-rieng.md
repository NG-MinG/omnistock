# ADR-0012: Tập huấn là một quán riêng, không phải cờ trên đơn

**Ngày:** 24/12/2026 · **Trạng thái:** Chấp nhận (AI quyết theo ủy quyền, chờ người review)

## Bối cảnh
TEN-5 cần chỗ cho nhân viên tập mà không sinh doanh thu. Phần mềm khác thường có công tắc "chế độ tập huấn" trên máy bán, đơn tạo lúc đó mang cờ và bị bỏ khỏi báo cáo.

## Quyết định
Tạo một tenant mới, `training_of` trỏ về quán thật, chép thiết lập và nhân viên sang. Không có cờ nào trên đơn.

- Bật nhầm, hay cố ý bật công tắc lúc bán thật, là giấu được doanh thu; đơn đã nằm ở tenant khác thì không ai "chuyển" được.
- Mọi báo cáo, luật cảnh báo, sổ kho không phải nhớ loại đơn tập ra. Cách ly dùng lại RLS sẵn có.
- Mỗi module tự khai báo bảng thiết lập của mình qua `TrainingSetup`; module `tenancy` chỉ chuyển dữ liệu, không biết nghĩa của cột nào (luật 7).

## Đổi lại
- Thực đơn sửa sau khi tạo không tự sang: phải làm mới.
- Thêm bảng thiết lập mới thì phải nhớ khai báo; có test so danh sách bảng để không quên.
- Mỗi lần làm mới để lại một tenant đã đóng.
