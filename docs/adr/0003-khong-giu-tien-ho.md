# ADR-0003: Không giữ tiền hộ cửa hàng

**Trạng thái:** Đề xuất, chờ luật sư (L8) · 22/12/2026

**Bối cảnh.** Có thể cho tiền chạy qua Omnistock để thu phí và chia hoa hồng dễ hơn. Làm vậy kéo theo giấy phép, rủi ro rửa tiền và trách nhiệm khi có tranh chấp.

**Quyết định.** Tiền bán hàng vào thẳng tài khoản của tenant. Omnistock chỉ nhận **tín hiệu** đã có tiền, và thu phí thuê bao riêng. Hoa hồng partner trả từ phí thuê bao.

**Hệ quả.** Không tự trừ phí theo đơn được, phải thu thuê bao và xử lý nợ. Hoàn tiền do cửa hàng thực hiện, hệ thống ghi nhận và đối soát. Tài khoản nhận tiền thành mục tiêu tấn công, nên đổi tài khoản phải xác thực lại và chờ 24 giờ (F-37).
