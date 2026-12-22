# AURA Music trên Worker `auramusic`

Dùng hướng dẫn này nếu bạn đã kết nối Worker với kho `trongcheckmateking/Aura-music`. Giữ lại Worker hiện có. Trình cài từ ZIP sẽ tạo một Worker khác. Dữ liệu, tài khoản và khóa trên web thử nghiệm cũ không tự chuyển sang máy chủ này.

## 1. Chuẩn bị trong cùng một tài khoản Cloudflare

1. Trên [Cloudflare Dashboard](https://dash.cloudflare.com/), mở **Workers & Pages → auramusic → Domains**. Ghi lại URL dạng `https://auramusic.tenban.workers.dev`. Nếu chưa có URL, vào **Workers & Pages → Your subdomain**. Ví dụ nếu tài khoản có `tenban.workers.dev` thì thêm `https://auramusic.` phía trước. Dùng tên miền con thực tế của bạn.
2. Mở **Storage & databases → D1 SQL Database → Create database**. Tạo cơ sở dữ liệu `auramusic-db` hoặc chọn đúng cơ sở dữ liệu AURA đã tạo. Sao chép **Database ID** trong trang chi tiết. Tránh nhầm với Account ID. Lần triển khai đầu sẽ tạo các bảng.
3. Vào **R2 Object Storage → Overview**. Nếu Cloudflare yêu cầu đăng ký R2, hãy xem điều kiện thanh toán và [chi phí](https://developers.cloudflare.com/r2/pricing/) trước khi quyết định. Chọn **Create bucket**, đặt tên `auramusic-music` rồi tạo. Giữ quyền truy cập riêng tư. Nếu đã có kho AURA phù hợp, có thể dùng lại và điền tên ở bước 2.

## 2. Cấu hình bản dựng

Mở **Workers & Pages → auramusic → Settings → Build → Build variables and secrets**. Thêm hai biến văn bản sau và lưu. Các giá trị ví dụ cần được thay bằng thông tin vừa ghi.

| Tên | Giá trị |
| --- | --- |
| `AURA_D1_ID` | Database ID của `auramusic-db` |
| `AURA_ORIGIN` | URL HTTPS của Worker, ví dụ `https://auramusic.tenban.workers.dev`, không thêm đường dẫn |

Nếu tên kho khác `auramusic-music`, thêm biến `AURA_R2_BUCKET` bằng tên kho thực tế. Khóa Google và YouTube sẽ được thêm riêng ở bước 4.

Trong **Settings → Build**, sửa lệnh triển khai trước khi chọn nhánh. Giữ nguyên lệnh cho môi trường thử nghiệm hoặc tắt **Enable Preview Builds** nếu bạn chỉ cần bản chính. Chỉ dùng lệnh triển khai dưới đây cho Production.

| Mục | Điền |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npm run deploy:cf` |
| Branch control → Production branch | `aura/reliability-catalog-and-pwa` |

Lưu cấu hình. Mỗi lần đẩy mã mới lên nhánh Production sẽ kích hoạt triển khai. Nếu sau này bạn gộp nhánh này vào `main`, có thể chuyển Production branch về `main` sau khi kiểm tra mã đã gộp.

## 3. Chạy bản mới

Trong **Deployments**, kiểm tra bản dựng mới nhất dùng đúng nhánh ở trên. Nếu chưa có, dùng tùy chọn tạo bản dựng mới của nhánh đó nếu có, hoặc đẩy một commit mới lên nhánh đã chọn. Nút **Retry build** trong lần lỗi cũ trên `main` sẽ không giúp chuyển sang mã mới.

Khi dùng `npm run deploy:cf`, Wrangler kiểm tra gói, áp dụng các thay đổi cấu trúc D1 còn thiếu rồi triển khai Worker với hai liên kết `DB` và `BUCKET`. Với cơ sở dữ liệu đã có nội dung, hãy sao lưu trước khi nâng cấp. Nếu lỗi ở bước D1, kiểm tra Database ID, tài khoản và quyền sửa D1 của build token. Nếu lỗi ở R2, kiểm tra tên kho và trạng thái R2.

Khi **Deploying** hoàn tất, mở URL ở bước 1 và thử phát một bài mẫu. Có thể nghe ở chế độ khách trước khi đăng nhập Google.

## 4. Đăng nhập Google và ghép điện thoại

1. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview), chọn dự án AURA. Nếu cần khởi tạo, chọn **Get started**, điền tên **AURA Music**, email hỗ trợ và email liên hệ. Chọn **External** nếu dùng Gmail cá nhân. Khi ứng dụng đang ở chế độ Testing, thêm Gmail thử nghiệm trong **Audience → Test users**.
2. Vào [Clients](https://console.cloud.google.com/auth/clients) → **Create client → Web application**, đặt tên **AURA Music Web**. Trong **Authorized redirect URIs → Add URI**, dán URL ở bước 1 và nối thêm `/api/auth/callback`. Ví dụ `https://auramusic.tenban.workers.dev/api/auth/callback`. Giữ đúng tên miền, không có dấu gạch chéo ở cuối. Luồng này không yêu cầu JavaScript origins. Chọn **Create**, lưu Client ID và Client Secret ở nơi riêng tư.
3. Quay lại **Workers & Pages → auramusic → Settings → Variables and Secrets → Add**. Chọn kiểu **Secret**, thêm từng biến `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` bằng hai giá trị tương ứng. Lưu và triển khai thay đổi. Giữ các khóa ngoài GitHub, nhật ký bản dựng và ảnh chụp.
4. Nếu muốn tìm trên YouTube, bật [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), [tạo khóa](https://console.cloud.google.com/apis/credentials) giới hạn cho API đó rồi thêm Secret `YOUTUBE_API_KEY` ở cùng nơi. Nếu từng chia sẻ khóa, hãy thay trên các máy chủ đang dùng rồi thu hồi khóa cũ. Để nhận nhạc người dùng tải lên, đặt thêm `AURA_MODERATOR_EMAILS` bằng Gmail đã xác minh của người duyệt.
5. Trên điện thoại mở web mới, đăng nhập Google, tạo hồ sơ rồi vào **Cá nhân → Kết nối Android → Tạo mã kết nối**. Trong AURA Music Android 1.4.2, vào **Cá nhân → Kết nối AURA**, dán mã, kiểm tra tên miền rồi kết nối. Thử thích một bài trên web và kiểm tra lại trên điện thoại. Giữ mã ghép riêng tư.

## Kiểm tra dành cho người phát triển

Để kiểm tra một bản Git sạch với Node 24, chạy `npm ci` rồi `npm run build`. Đặt hai biến của bước 2 trong môi trường cục bộ và chạy `npm run check:cf`. Lệnh kiểm tra chỉ dùng `wrangler deploy --dry-run` và D1 cục bộ. Bản dựng Git không cần tệp `.openai/hosting.json`.

Tham khảo [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Worker Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) và [Google OAuth cho máy chủ web](https://developers.google.com/identity/protocols/oauth2/web-server).
