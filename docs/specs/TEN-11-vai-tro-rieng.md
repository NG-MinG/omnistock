# TEN-11: Vai trò riêng của quán

**Trạng thái:** AI duyệt theo ủy quyền của chủ dự án ngày 25/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (quyền, RLS, migration)

## Vấn đề
Bảy vai trò cố định không khớp với người thật. Quán nhỏ có một người vừa thu ngân vừa coi kho; hôm nay chủ phải cho họ làm quản lý, tức là cho cả quyền duyệt hủy, xem doanh thu. Ngược lại, có thu ngân mới vào chưa được giảm giá hay ghi nợ, có quản lý không được xem báo cáo, mà không có chỗ nào để bớt.

## Phạm vi
Làm: chủ quán đặt một vai trò có tên, gộp việc của vài vai trò có sẵn và bớt một số quyền; giao vai trò đó khi mời hoặc sửa nhân viên.

Không làm: thêm quyền lẻ ngoài phạm vi các vai trò có sẵn; vai trò theo từng cửa hàng khác nhau của cùng một người; vai trò của người ở đại lý; giới hạn theo giờ làm.

## Quy tắc
1. Vai trò riêng = tên + một hay nhiều **việc gốc** + các **quyền bị bớt**. Người giữ vai trò làm được mọi thứ mà một trong các việc gốc làm được, trừ phần bị bớt.
2. Việc gốc: Thu ngân, Phục vụ, Bếp, Kho, Tài xế, gộp thoải mái. Quản lý thì đứng một mình, chỉ để bớt quyền. Không có vai trò riêng nào là chủ quán.
3. Quyền bớt được, và ai đang có:

| Quyền | Việc gốc có quyền này |
|---|---|
| Giảm giá, tặng món (`DISCOUNT`) | Quản lý, Thu ngân |
| Hoàn tiền, đổi trả (`RETURN`) | Quản lý, Thu ngân |
| Ghi nợ cho khách (`CREDIT`) | Quản lý, Thu ngân |
| Thu, chi ngoài bán hàng (`CASH_MOVE`) | Quản lý, Thu ngân |
| Sửa thực đơn, giá (`MENU`) | Quản lý |
| Xem báo cáo, lãi, hao hụt (`REPORTS`) | Quản lý |
| Mời, sửa, ngừng nhân viên (`STAFF`) | Quản lý |

   Bớt `DISCOUNT` là không tự đặt giảm giá và không báo giá thấp hơn giá bán; người quản lý đó vẫn duyệt được yêu cầu của người khác. Báo hết món không thuộc `MENU`. Bớt quyền mà việc gốc vốn không có thì máy chủ bỏ qua.
4. **Gộp việc không nới kiểm soát.** Người xin vẫn không tự duyệt, kể cả khi họ có cả việc thu ngân lẫn bếp. Đếm két, đếm kho vẫn không thấy số máy. Món đã nấu, đã in bill vẫn cần quản lý. Nhân viên gộp việc không bao giờ bằng quản lý.
5. Chỉ **chủ quán** tạo, sửa, ngừng dùng vai trò riêng. Quản lý xem được danh sách và giao được các vai trò không có việc Quản lý, cho nhân viên của cửa hàng mình.
6. Sửa vai trò có hiệu lực ngay ở yêu cầu kế tiếp của mọi người đang giữ. Màn hình nói trước bao nhiêu người bị đổi.
7. Còn người đang giữ, hoặc còn lời mời chưa nhận, thì không ngừng dùng được. Không xóa: nhật ký cũ còn nhắc tới.
8. Tên 1–50 ký tự, không trùng vai trò đang dùng khác (không phân biệt hoa thường). Tối đa 20 vai trò đang dùng.
9. Mỗi lần tạo, sửa, ngừng, giao đều có nhật ký với trước và sau.
10. Quán không đặt gì thì mọi thứ như cũ.

## Tiêu chí chấp nhận
- AC1. Vai trò "Thu ngân kiêm kho": mở ca, thu tiền được; lập phiếu nhập được; không vào danh sách nhân viên, báo cáo, không duyệt phiếu kho; tồn kho không kèm số sổ.
- AC2. Gộp Thu ngân và Bếp: tự duyệt yêu cầu hủy của mình → 409 `OWN_REQUEST`; duyệt món đã nấu của người khác → 409 `NEEDS_MANAGER`.
- AC3. Bớt từng quyền ở bảng trên → 403 ở đúng API đó, việc khác của vai trò vẫn chạy.
- AC4. Sửa vai trò → người đang giữ bị đổi ngay ở yêu cầu kế tiếp, có đúng một dòng nhật ký. Gửi lại → không thêm dòng.
- AC5. Quản lý tạo vai trò → 403. Quản lý giao vai trò có việc Quản lý → 403; giao vai trò nhân viên → được. Quản lý bị bớt `STAFF` → không giao được gì.
- AC6. Vai trò của quán khác → 404 khi sửa, khi giao, khi mời. Hai quán đặt trùng tên → được.
- AC7. Gộp Quản lý với việc khác, có Chủ quán, không có việc nào → 400. Trùng tên → 409 `ROLE_NAME_TAKEN`.
- AC8. Ngừng vai trò đang có người giữ hoặc đang chờ nhận lời mời → 409 `ROLE_IN_USE`.
- AC9. Mời bằng vai trò riêng, sửa vai trò trước khi người đó nhận → người đó nhận bản mới.
- AC10. Bếp kiêm tài xế: chỉ thấy đơn web giao cho mình; có trong danh sách người giao.
- AC11. Hai người sửa cùng lúc → người sau 409 `EDIT_CONFLICT`.
- AC12. Danh sách "quán của tôi" trả đủ tên vai trò, việc gốc, quyền bị bớt; không đọc được vai trò của quán mà mình không làm.
- AC13. Quán tập huấn có cùng vai trò.

## Ca lỗi
Gửi hai lần: cùng mã thì không đổi gì. Chủ sửa vai trò đúng lúc quản lý giao nó: cả hai khóa dòng vai trò trước, nên người được giao luôn nhận bản mới. Mất mạng: gửi lại được.

## Lạm dụng
1. **Thu ngân kiêm kho bán không ghi đơn rồi tự sửa kho cho khớp (F-01):** phiếu xuất, kiểm kê vẫn chờ quản lý; hao hụt theo người và so đơn với kho vẫn chạy. Màn hình nhắc chủ quán khi gộp Thu ngân với Kho.
2. **Quản lý tự nới quyền:** không sửa được vai trò, không giao được việc Quản lý, không sửa được chính mình.
3. **Chủ quán bị chiếm tài khoản:** chủ quán bắt buộc hai lớp; nhật ký có neo ngoài.
4. **Tenant khác:** RLS, khóa ngoại ghép từ `membership` và `invitation`.
5. **Đại lý vào hỗ trợ:** đường dẫn này không nằm trong danh sách được xem.

## Dữ liệu và API
Migration V72: `shop_role` (RLS; đọc thêm được dòng của chính mình khi chưa chọn quán, như `membership`), `membership.shop_role_id`, `invitation.shop_role_id`. `membership.role` giữ việc gốc đứng đầu, để mọi câu đếm chủ quán, quản lý như cũ.

`GET /api/v1/shop-roles`, `PUT /api/v1/shop-roles/{id}`. `POST /invitations`, `PUT /members/{id}/access` nhận thêm `shopRoleId`; có nó thì `role` do máy chủ lấy từ vai trò riêng. `GET /me/tenants` thêm `roleName`, `roles`, `denied`; `GET /members` thêm `shopRoleId`.

Trong mã: `CurrentUser.require(Role...)` đạt khi người đó có một trong các việc; `CurrentUser.requireRight(Right)` chặn quyền bị bớt.

## Dữ liệu cá nhân và pháp lý
Không thu thập thêm.

## Phát hành
Cột mới để trống được. Lùi bản thì người giữ vai trò riêng trở về việc gốc đứng đầu; quyền bị bớt mất tác dụng, nên khi đã dùng thì tiến sửa, không lùi.

## Câu hỏi còn mở
- Có cần bớt quyền duyệt (hủy, giảm giá, trả hàng) cho quản lý không? Chưa làm: lúc đông mà không ai duyệt được thì quán đứng.

---

# Đợt 2: bật tắt từng việc

**Trạng thái:** chủ dự án duyệt ngày 29/12/2026, **chờ người review từng dòng** · **Mức rủi ro:** Đỏ (quyền, migration)

## Vấn đề
Bảng Phân quyền liệt kê 53 việc, nhưng khi tạo vai trò chỉ bớt được 7 quyền. Chọn Phục vụ, Bếp, Kho hay Tài xế thì không có gì để chỉnh. Chủ quán không đặt được "phục vụ không nhận đơn web", "thu ngân không thu nợ", "quản lý kho không xem sổ tiền".

## Phạm vi
Làm: mọi việc trong bảng Phân quyền mà nhân viên hoặc quản lý đang làm được đều có công tắc riêng ở vai trò riêng: 47 việc (48 từ khi có "Sửa mẫu in", [PRN-1](PRN-1-quan-ly-phieu-in.md); nay thêm "Nhập đơn từ file sàn", [CHN-7](CHN-7-nhap-don-tu-file-san.md)). Sáu việc chỉ chủ quán làm thì không có công tắc: mức giảm giá và phí, nợ nhà cung cấp, nợ và xóa khách, voucher và điểm, thiết lập, vai trò riêng.

Không làm: cho một việc mà không việc gốc nào có (muốn thêm thì gộp thêm việc gốc, hoặc lấy Quản lý rồi tắt bớt); quyền theo từng cửa hàng; giới hạn theo giờ; sửa bảy vai trò có sẵn.

## Quy tắc (thêm vào mười quy tắc ở trên)
11. Mỗi việc trong bảng có đúng một quyền. Mới chọn việc gốc thì mọi việc của nó đang bật; chủ quán tắt việc không muốn giao. Vẫn chỉ lưu phần **bị tắt**.
12. Tắt thì máy chủ từ chối lệnh của việc đó (403). Màn hình ẩn nút, và ẩn cả mục khi không còn việc nào trong mục. Dữ liệu cần cho việc khác thì vẫn đọc được, ví dụ tắt "Mở, chuyển, gộp bàn" vẫn thấy sơ đồ bàn để gọi món.
13. Việc phụ thuộc: tắt "Thu tiền, mở và đóng ca" thì tắt luôn bán tại quầy, xin hoàn tiền, thu chi, ghi nợ, thu nợ, nhận cọc. Tắt "Gọi món, tạo đơn" thì tắt luôn bán tại quầy. Máy chủ tự thêm phần kéo theo khi lưu, không tin màn hình.
14. Quyền **duyệt** cũng tắt được ở quản lý (hủy món, giảm giá, tiền, kho). Chủ quán luôn duyệt được. Màn hình nói rõ: "Chỉ còn chủ quán và quản lý khác duyệt".
15. Tắt quyền duyệt không cho ai tự duyệt. Không công tắc nào nới giới hạn "có mức", "của mình", đếm mù hay "người xin không tự duyệt".
16. Vai trò đã lập giữ đúng quyền cũ: việc mới có công tắc thì đang bật. Quyền `MENU` tách thành hai (thực đơn chung, giá riêng của cửa hàng); ai đang bị bớt `MENU` thì bị tắt cả hai.
17. Tắt hết mọi việc thì không lưu được.
18. Tên một việc ở màn hình, ở bảng mục 9 của `08-nghiep-vu-chuan` và ở máy chủ là một.

## Màn hình
Phiếu Thêm vai trò: tên, việc gốc, rồi năm nhóm Bán hàng, Tiền, Hàng và kho, Khách hàng, Quản lý. Mỗi nhóm gập lại, ghi "9/11 việc"; mở ra là danh sách công tắc, kèm một dòng giới hạn nếu có. Có "Bật hết", "Tắt hết" ở từng nhóm. Chỉ hiện việc mà việc gốc đã chọn làm được. Quán bán lẻ không thấy việc về bàn, bếp. Danh sách vai trò ghi "Thu ngân. Tắt 3 việc".

## Tiêu chí chấp nhận
- AC14. Với từng quyền trong 47 quyền: vai trò bị tắt → 403 ở API của việc đó; cùng vai trò không tắt → không 403. Một test chạy qua cả bảng; thêm việc mới mà quên quyền thì test đỏ.
- AC15. Mỗi quyền bị tắt: các API của những việc khác trong cùng vai trò trả như trước.
- AC16. Gửi thẳng API tắt "Thu tiền" mà không gửi phần kéo theo → máy chủ lưu đủ phần kéo theo.
- AC17. Quản lý bị tắt duyệt hoàn tiền → 403 khi duyệt; chủ quán duyệt cùng yêu cầu đó được.
- AC18. Nâng cấp database có vai trò cũ: 7 quyền cũ giữ nguyên tác dụng; bớt `MENU` cũ → tắt cả hai quyền mới.
- AC19. Tắt hết → 400 `INVALID_ROLE`. Tên quyền lạ → 400.
- AC20. Người đang mở ca mà bị tắt "Thu tiền": vẫn đóng được ca đang mở của mình, không mở ca mới, không thu thêm.
- AC21. Mọi mục trên menu của người giữ vai trò mở được, không có mục nào vào là gặp 403.
- AC22. Nhật ký ghi danh sách việc bị tắt trước và sau.

## Ca lỗi
Tắt quyền khi người đó đang làm dở: lệnh kế tiếp bị từ chối, dữ liệu đã nhập còn trên màn hình. Ca đang mở thì theo AC20, để không có két bỏ lửng.

## Lạm dụng
1. **Nhân viên:** bật tắt chỉ bớt đi, không có đường nào cho nhân viên quyền duyệt hay quyền của chủ quán. Gọi thẳng API vẫn bị chặn vì kiểm ở máy chủ.
2. **Quản lý:** không sửa được vai trò (quy tắc 5), nên không tự bật lại quyền.
3. **Khách, đại lý:** không gọi được đường dẫn này.
4. **Quán khác:** RLS như đợt 1.
5. **Quên một chỗ kiểm:** rủi ro lớn nhất, vì tắt mà vẫn làm được thì chủ quán tin nhầm. AC14 chạy trên cả bảng để chặn.

## Dữ liệu và API
Một migration (số kế tiếp còn trống): nới ràng buộc `shop_role.denied`, chuyển `MENU`. Không thêm bảng, cột. API giữ nguyên đường dẫn, `denied` nhận thêm giá trị.

## Phát hành
Bản cũ không đọc được tên quyền mới, nên sau khi có vai trò dùng quyền mới thì tiến sửa, không lùi bản.

## Giả định đã chọn
- Tắt được quyền duyệt của quản lý (câu hỏi còn mở ở đợt 1), vì chủ quán vẫn duyệt được trên điện thoại.
- Không thêm việc lẻ ngoài việc gốc: thu ngân được duyệt tiền là mở lại đường tự xin tự duyệt giữa hai người thân nhau.
