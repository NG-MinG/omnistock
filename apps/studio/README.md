# Xưởng dựng ảnh, phim và cảnh 3D

Làm ảnh, phim cho `apps/landing`. Vì sao làm thế này: `docs/adr/0013-xuong-dung-phim.md`.

```sh
pnpm install --ignore-workspace
pnpm assets     # tải mẫu vật CC0 của Poly Haven vào kho/
pnpm shoot      # chụp bằng Blender vào phoi/, 15 đến 25 phút
pnpm render     # ghép chuyển động, ghi vào apps/landing
pnpm bake       # nung ánh sáng bảy tiệm vào nuong/, rồi nén sang apps/landing/public/stalls, khoảng 12 phút
pnpm render --look Day 0 120   # chụp thử vài khung hình ra xem/
```

`blender/luxe.py` và `blender/goods.py` là vật liệu, bục, món hàng, `blender/scenes.py` là cách bày và ánh sáng, `blender/bake.py` đổi một tiệm thành hình khối và ảnh bề mặt cho three.js, `src/sales.ts` là đơn mẫu và nhịp phim.
Làm lại một tiệm: `scripts/shoot.sh noodle noodle --samples 160`, `scripts/bake.sh noodle --samples 80 --size 3072`, `node scripts/pack.ts`, `pnpm render`.

Mỗi tiệm có tấm đủ đèn và tấm `-toi` chỉ còn đèn viền; quầy có thêm `-dem` cho phim cuối trang.
Xem nhanh khi đang bày: `scripts/shoot.sh cafe thu-cafe --scale 0.45 --samples 30`, khoảng 10 giây.

Nước trong ly, chai dựng bằng `poured` (`blender/kit.py`): đưa vào mặt trong của ly để nước bám sát thành. Đừng làm mịn lưới của nước, nó sẽ co lại.

Danh sách mẫu vật: đầu tệp `scripts/assets.ts`. Tất cả từ [Poly Haven](https://polyhaven.com/license), giấy phép CC0.

## Phim hướng dẫn quán buffet

Sáu phim: tổng quan (`buffet-service`), rồi mỗi vai một phim (`waiter`, `cashier`, `kitchen`, `manager`, `guest`). Danh sách ở `src/service-film/films.ts`.

Phim quay từ phần mềm đang chạy, không vẽ lại màn hình. Đổi giao diện hay câu chữ thì quay lại phim có màn đó:

```sh
VIENEU_PYTHON=.venv/bin/python pnpm voice   # đọc lời thành tiếng, vào quay/voice
cd ../admin && pnpm exec playwright test -c playwright.film.config.ts film/waiter   # bấm và quay từng cảnh, 4 tới 7 phút mỗi phim
pnpm render:service waiter --look   # chụp mỗi câu, mỗi nhãn một khung hình ra xem/service/waiter, mở ra xem trước
pnpm render:service waiter          # phim, ảnh chờ, phụ đề, mục lục sang apps/landing
```

- Kịch bản và lời đọc ở một chỗ: `src/service-film/script.ts` (tổng quan) và `roles/` (từng vai). Thao tác của từng câu ở `apps/admin/film/<tên phim>.spec.ts`; các phim theo vai mở cùng một quán mẫu bằng `openNight` ở `film/shop.ts`.
- Ở `roles/`, `talk.ts` tự đổi con số, "buffet", "QR", "OTP" sang chữ để giọng máy đọc đúng.
- Mỗi chương và mỗi việc có một câu dẫn (`lead`): sắp làm gì, vì sao. Mỗi lần bấm, gõ, chỉ vào đâu đều kèm một nhãn ngắn; thiếu nhãn thì không qua được kiểm kiểu. Nhịp bấm và khoảng nghỉ là các hằng số ở đầu `apps/admin/film/stage.ts`.
- Trước khi quay cần `make up` và API chạy riêng như `make e2e-aside` (`docs/10-devops.md`). Thêm `NHAP=1` để chạy nháp một phút, không quay, dò nút đã đổi tên.
- **Giọng đọc là "Hải Đăng" của [VieNeu-TTS v3 Turbo](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo)**, chạy trên máy, không gửi lời đi đâu. Trang gốc ghi giấy phép Apache-2.0, tiếng tạo từ giọng có sẵn được dùng thương mại (đọc ngày 29/12/2026). Đổi giọng ở `VOICE`, nhịp đọc ở `SPEED` trong `scripts/voice.ts`.
- Cài giọng: Python 3.11 trở lên, `python3 -m venv .venv && .venv/bin/pip install vieneu==3.9.2`; lần đầu tải mô hình khoảng 1,1 GB. ONNX báo "External data path escapes model directory" thì tệp mô hình đang là liên kết trong bộ nhớ đệm của Hugging Face: chép thành tệp thật sang một `HF_HOME` khác.
- Mỗi lần đọc ra hơi khác nhau. Câu nào nghe chưa rõ thì xóa tệp của câu đó trong `quay/voice`, chạy lại `pnpm voice`, rồi quay lại vì độ dài câu đã đổi.
