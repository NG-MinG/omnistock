# ADR-0013: Xưởng dựng ảnh, phim và cảnh 3D cho trang giới thiệu

**Ngày:** 25/12/2026 · **Trạng thái:** Chấp nhận (AI quyết theo ủy quyền, chờ người review) · **Sửa:** 28/12/2026, thêm cảnh 3D chạy trong trình duyệt theo yêu cầu người dùng

> **31/12/2026:** phần quán ăn đã bỏ khỏi phần mềm ([ADR-0015](0015-chi-ban-le-da-kenh.md)). Kịch bản quay sáu phim quán buffet (`apps/admin/film/`) đã xóa, nên không quay lại được các phim đó; phim đã dựng vẫn còn ở trang giới thiệu tới khi trang được sửa.

## Bối cảnh
Trang giới thiệu cần ảnh sản phẩm nhiều nghề và chuyển động, trông như ảnh chụp thật. Chưa có quán thật để chụp, và không được trình bày ảnh giả như thật. Bản đầu dựng đồ chơi 3D bằng three.js đã bị người dùng bỏ vì không tự nhiên. Sau đó người dùng yêu cầu 3D động thật thay ảnh tĩnh, nhưng vẫn phải giống thật.

## Quyết định
Dựng ở máy cá nhân, chỉ đưa tệp đã nén lên web. Mọi thứ ở `apps/studio`:

1. **Blender 4.5 LTS, Cycles** chụp ảnh tĩnh từ kịch bản Python (`blender/`). Phần lớn món hàng và bục đá, đồng, kính, da, len tự dựng (`blender/luxe.py`, `goods.py`); trái cây, bánh, kính mắt, ánh sáng phòng chụp lấy từ Poly Haven, giấy phép CC0. Màu quy theo Khronos PBR Neutral, loại dành cho ảnh sản phẩm: AgX làm trái cây và tường bị nhợt.
2. **Remotion** ghép chuyển động: chiếu màn hình và dòng bill lên đúng bốn góc Blender đo được, chuyển sáng sang tối.
3. **three.js** dựng bảy tiệm ở nửa trên trang chủ; cuộn trang là chuyển từ tiệm này sang tiệm kia. Ánh sáng không tính trên máy khách: Cycles nung sẵn vào ảnh bề mặt, nhìn từ đúng chỗ máy quay đứng, nên thủy tinh và kim loại vẫn giống ảnh chụp mà điện thoại chỉ phải dán ảnh lên hình khối. Mỗi tiệm nung hai lần, đủ nắng và chỉ đèn viền (`-toi`); trình duyệt trộn hai lớp để nắng quét vào.
4. **Mỗi tiệm một phim trường riêng, chuyển bằng ánh sáng.** Đèn tắt ở tiệm cũ, nắng quét qua tiệm mới từ trái sang, máy quay lùi nhẹ về chỗ rồi dừng êm. Đồ vật nằm yên. Bản đồ vật bay tách rời bị người dùng chê xấu, thiếu chuyên nghiệp; bản đường gạt trên quầy gỗ, tường cũ bị chê đồ vật chưa sang, chưa hiện đại (đều ngày 28/12/2026). Tên nghề sơn lên tường, đứng sau món hàng (`street/sign.ts`), lấy sáng tối từ chính ảnh tường.
5. **Ảnh và chữ là trang đầy đủ, 3D là phần thêm.** Cảnh 3D và phim chỉ tải sau khi trang tải xong, khi mạng đo được trên 2,5 Mbps, có card đồ họa thật, và người xem không tắt chuyển động hay bật tiết kiệm dữ liệu (`apps/landing/src/able.ts`). Mỗi lúc chỉ tải tiệm đang xem và các tiệm gần đó.
6. **Phim hướng dẫn quay từ phần mềm đang chạy** (29/12/2026): Playwright bấm thật trên một quán mẫu, Chromium xuất từng khung hình nét gấp đôi kèm giờ vẽ, Remotion thêm con trỏ, lia máy, chữ và lời đọc. Không vẽ lại giao diện, nên phim không nói điều phần mềm chưa làm được. Từ 30/12/2026 có một phim tổng quan và năm phim theo vai, để mỗi người chỉ xem phần của mình. Cách làm: `apps/studio/README.md`.

`apps/studio` có khóa gói riêng, không nằm trong workspace chung, nên CI và ba app kia không phải cài nó.

## Không chọn
- **Ảnh từ dịch vụ AI:** tốn tiền theo lượt, cần người dùng đồng ý, khó giữ cùng một quầy qua nhiều ảnh.
- **Tính ánh sáng ngay trên trình duyệt:** nặng, và trông như đồ chơi.
- **glTF, Draco, KTX2:** cần bộ giải nén WebAssembly, phải nới CSP. Định dạng `.bin` tự viết chỉ có tọa độ, đọc bằng vài dòng.
- **Lời mẫu của MotionSites** (người dùng gợi ý, 28/12/2026): thư viện trả tiền. Chỉ lấy ý chung: chữ lớn nằm sau vật, cảnh toàn màn hình, thanh menu nổi, tấm kính mờ, chữ đậm dần theo tay cuộn; không mua, không chép lời mẫu.
- **React Three Fiber:** trang không có React.

## Đổi lại
- **Giấy phép Remotion:** miễn phí cho cá nhân, tổ chức phi lợi nhuận và công ty tối đa 3 người; công ty lớn hơn phải mua ([điều khoản](https://www.remotion.dev/license)). Blender là phần mềm GPL, ảnh làm ra không bị ràng buộc.
- Chụp lại toàn bộ mất khoảng 15 đến 25 phút trên M4 Pro và cần khoảng 1 GB trống. Ảnh gốc ở `phoi/`, mẫu vật ở `kho/` không đưa vào git; tải lại được.
- Ảnh HDR chỉ để chiếu sáng. Kim loại, kính, đồ bóng soi vào một phông chuyển sắc theo màu tường (`backdrop` ở `kit.py`); soi thẳng HDR thì quả cầu gương hiện cửa sổ, bàn ghế của một căn phòng lạ.
- Máy quay chỉ xê dịch ít quanh chỗ đứng: ánh phản chiếu đã nung theo góc đó.
- Tường nới rộng hơn khung hình (`SPAN` trong `blender/scenes.py`, ghi vào đầu tệp `.bin`); màn hình rất rộng thì khung tự thu lại để không lộ mép.
- Giọng đọc của phim hướng dẫn là VieNeu-TTS, Apache-2.0, chạy trên máy lúc dựng (`apps/studio/README.md`). Không dùng giọng hệ thống macOS vì chỉ cho dùng cá nhân.
- Ảnh là hình dựng. Khi có quán thật thì thay bằng ảnh chụp ở đó.
