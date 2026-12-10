# AR Polaroid Studio — Ảnh chuyển động WebAR không cần App

Hệ thống WebAR tĩnh (chạy hoàn toàn trên **GitHub Pages**, không cần cài app, hoạt động trên iOS Safari & Android Chrome) cho phép:
1. Tải lên **1 tấm ảnh + 1 đoạn video** (hoặc trích 1 khung hình trực tiếp từ video).
2. Tự động biên dịch file nhận diện ảnh AR (`.mind`) ngay trên trình duyệt bằng **MindAR**.
3. Xuất khung **Polaroid chuẩn in 300 DPI** (6×9 cm, 8.8×10.7 cm, hoặc 10×15 cm) kèm **mã QR** + tùy chọn **tờ in A4 có đường cắt**.
4. Xuất gói **ZIP** để thả vào repo, hoặc bấm **1 nút đẩy thẳng lên GitHub Pages**.

---

## 🔗 Link sử dụng trực tiếp

- **Trang chủ & Ảnh demo mẫu (quét thử ngay trên màn hình):**  
  `https://thoaivo76.github.io/ar-polaroid-demo/`
- **Tạo ảnh Polaroid AR mới (Creator Studio):**  
  `https://thoaivo76.github.io/ar-polaroid-demo/create.html`
- **Mở trực tiếp Camera AR cho ảnh mẫu Hội An:**  
  `https://thoaivo76.github.io/ar-polaroid-demo/view.html?id=demo-hoian`

---

## 📷 Cách quét thử ngay

1. Mở trang chủ trên máy tính (hoặc tải file `items/demo-hoian/polaroid.png` / `print-a4.png` mang đi in).
2. Dùng camera điện thoại quét **mã QR** ở góc dưới bên phải tấm ảnh Polaroid.
3. Nhấn **Bật Camera AR & Âm thanh** (1 chạm để trình duyệt mở khóa cả camera và âm thanh).
4. Soi thẳng camera vào bức ảnh Hội An → ảnh sẽ chuyển động theo video có nhạc nền, khớp khít đúng viền khung ảnh!

---

## ✨ Cách tự tạo tấm ảnh AR của riêng bạn

1. Truy cập trang [`create.html`](https://thoaivo76.github.io/ar-polaroid-demo/create.html).
2. Tải lên **Video** (MP4/MOV, khuyên dùng 5–15 giây, <15MB để tải nhanh trên 4G) và **Ảnh in** (hoặc kéo thanh chọn khung hình từ video để khớp 100%).
3. Chọn cỡ khung in (`6×9 cm`, `8.8×10.7 cm`, hoặc `10×15 cm`), nhập dòng chú thích viết tay và mã URL.
4. Nhấn **Biên dịch AR (.mind) & Tạo ảnh in 300 DPI**.
5. Tải ảnh in (Polaroid đơn hoặc tờ A4 có đường cắt) và chọn 1 trong 2 cách đưa lên mạng:
   - **Cách 1 (Thủ công):** Tải gói ZIP, giải nén thư mục `items/<id>/` vào repo rồi `git push`.
   - **Cách 2 (1 nút bấm):** Tạo GitHub Fine-grained Personal Access Token (chỉ cấp quyền **Contents: Read and write** cho repo `ar-polaroid-demo`), dán vào ô Token (lưu cục bộ trên trình duyệt) và bấm **Đẩy thẳng lên GitHub Pages ngay**.

---

## 🖨 Mẹo in ảnh để quét AR mượt nhất

- Khi in tờ A4 (`print-a4.png`), chọn tỷ lệ **100% (Actual Size / Không co giãn / Fit to page = OFF)** để kích thước ảnh đúng chuẩn `6×9 cm`.
- Nên in trên **giấy ảnh lụa / bán bóng (matte / satin / luster)** thay vì giấy quá bóng để hạn chế lóa đèn khi soi camera.
- Chọn ảnh có nhiều chi tiết và độ tương phản tốt (tránh ảnh quá mờ hoặc nền trơn đơn sắc) để MindAR bắt điểm nhanh và giữ video ổn định.
