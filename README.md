# MAGNET MATES – Bản chơi thử trên trình duyệt

Game giải đố vật lý 2D về hai người bạn nam châm: **Mag** (cực Bắc, đỏ cam) và **Net** (cực Nam, xanh). Người chơi điều khiển luân phiên hai nhân vật và dùng quy luật hút – đẩy để vượt vực, kéo vật kim loại, kích hoạt cơ cấu và cùng nhau tới Cổng thoát.

- Phiên bản: v0.1.0 – cập nhật 17/12/2026
- Công nghệ: HTML5, CSS3, JavaScript thuần, Canvas 2D, Web Audio, LocalStorage. Không thư viện ngoài, không bước build, không gọi dịch vụ ngoài khi chơi.
- Nội dung: 2 nhân vật, 6 màn, 7 loại chướng ngại, 6 loại vật thể tương tác, lưu tiến độ.

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `index.html` | Trang game, toàn bộ màn hình UI (có thuộc tính `data-ui` khớp mã UI ở Sheet 08) |
| `css/style.css` | Giao diện |
| `js/data.js` | **Toàn bộ thông số** vật lý, nhân vật, vật thể và 6 màn chơi (sửa ở đây để cân bằng) |
| `js/engine.js` | Vật lý, va chạm, lực từ, cơ cấu, luật thắng/thua |
| `js/render.js` | Art blockout vẽ bằng Canvas, VFX, nhãn mã asset |
| `js/main.js` | Vòng lặp game, điều khiển, UI, âm thanh, lưu dữ liệu, Thư viện asset |
| `qa.js` | Bộ kiểm thử tự động (không nạp trong bản chơi) |
| `tools/build_workbook.py` | Dựng workbook 12 sheet từ `data.js` |
| `tools/qa_results.json` | Kết quả kiểm thử thật dùng cho Sheet 12 |
| `MAGNET_MATES_Ho_so_thiet_ke.xlsx` | Workbook "HỒ SƠ THIẾT KẾ VÀ SẢN XUẤT GAME" |

## Chạy thử trên máy

Trình duyệt chặn một số tính năng khi mở file trực tiếp, nên hãy chạy một web server tĩnh trong thư mục này:

```powershell
python -m http.server 8000
```

Sau đó mở `http://localhost:8000` bằng Google Chrome.

## Điều khiển

| Phím | Chức năng |
|---|---|
| A/D hoặc ←/→ | Di chuyển |
| W / Space / ↑ | Nhảy (giữ lâu nhảy cao hơn) |
| Tab | Đổi nhân vật |
| Giữ chuột trái | Phát lực từ theo hướng con trỏ |
| Q / chuột phải | Đổi cực Bắc ↔ Nam |
| S / ↓ | Neo chân / bỏ neo |
| E | Gạt cần |
| R | Chơi lại màn |
| Esc | Tạm dừng |
| F2 / F3 | Hiện mã asset / hiện tầm lực và hộp va chạm |

## Deploy lên GitHub Pages (khuyến nghị)

1. Đăng nhập GitHub, tạo repository công khai mới, ví dụ `magnet-mates`.
2. Chọn **Add file → Upload files**, kéo thả `index.html` cùng các thư mục `css` và `js` (có thể kèm `tools` và README). Nhấn **Commit changes**.
3. Vào **Settings → Pages**, phần *Build and deployment* chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, nhấn **Save**.
4. Sau 1–2 phút, game có tại `https://<tên-tài-khoản>.github.io/magnet-mates/`.

Phương án khác: Netlify Drop (kéo thả thư mục tại app.netlify.com/drop khi đã đăng nhập) hoặc Cloudflare Pages (tải thư mục lên dạng "Direct Upload"). Không cần cấu hình build.

## Cập nhật đường dẫn trong workbook

Khi có URL công khai, dựng lại workbook để nút CHƠI GAME ở Sheet 01 trỏ đúng địa chỉ:

```powershell
python tools/build_workbook.py --url "https://<tên-tài-khoản>.github.io/magnet-mates/" --status "Đã triển khai công khai"
```

Đưa vào Google Sheets: mở Google Drive → **Mới → Tải tệp lên** → chọn file `.xlsx` → mở bằng Google Trang tính → **Tệp → Lưu dưới dạng Google Trang tính**. Ô HYPERLINK luôn mở game trong tab mới.

## Kiểm thử tự động

Mở game qua web server, mở Console (F12) và chạy:

```js
await new Promise(r => { const s = document.createElement('script'); s.src = 'qa.js'; s.onload = r; document.body.appendChild(s); });
await MM_QA.runAll();
```

Bot giải cả 6 màn bằng input mô phỏng và kiểm tra 12 tình huống vật lý. Kết quả lần chạy gần nhất: 6/6 màn thắng, 12/12 tình huống đạt (chi tiết ở Sheet 12).

## Lỗi đã biết

1. Khi cả hai đứng trên bệ di chuyển, phải đổi nhân vật để đưa từng người xuống (bệ dừng 1,5 giây ở mỗi đầu).
2. Vật thể rơi khỏi bản đồ không tự xuất hiện lại – nhấn R.
3. Hai nhân vật không va chạm nhau (có chủ đích).
4. Âm thanh là âm tổng hợp đơn giản.
5. Chưa hỗ trợ cảm ứng / điện thoại.
6. Chế độ duyệt riêng tư có thể chặn LocalStorage.

