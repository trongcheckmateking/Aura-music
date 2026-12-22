# AURA Music cá nhân · Workers và D1

Dùng hướng dẫn này nếu bạn đã kết nối Worker với kho `trongcheckmateking/Aura-music`. Giữ lại Worker hiện có. Trình cài từ ZIP sẽ tạo một Worker khác. Dữ liệu, tài khoản và khóa trên web thử nghiệm cũ không tự chuyển sang máy chủ này.

## 1. Chuẩn bị trong cùng một tài khoản Cloudflare

1. Trên [Cloudflare Dashboard](https://dash.cloudflare.com/), mở **Workers & Pages → auramusic → Domains**. Ghi lại URL dạng `https://auramusic.tenban.workers.dev`. Nếu chưa có URL, vào **Workers & Pages → Your subdomain**. Ví dụ nếu tài khoản có `tenban.workers.dev` thì thêm `https://auramusic.` phía trước. Dùng tên miền con thực tế của bạn.
2. Mở **Storage & databases → D1 SQL Database → Create database**. Tạo cơ sở dữ liệu `auramusic-db` hoặc chọn đúng cơ sở dữ liệu AURA đã tạo. Sao chép **Database ID** trong trang chi tiết. Tránh nhầm với Account ID. Lần triển khai đầu sẽ tạo các bảng.
3. Bỏ qua trang thanh toán R2. Bản cá nhân phát 9 bản nhạc kèm sẵn, lưu thư viện trong D1 và tắt đăng bản thu, ảnh đại diện và gửi nhạc từ Android. Nhạc riêng trên điện thoại vẫn ở trên máy. Tìm kiếm YouTube cần khóa riêng ở bước 4.

## 2. Cấu hình bản dựng

Mở **Workers & Pages → auramusic → Settings → Builds → Variables and secrets**. Thêm hai biến văn bản sau và lưu. Các giá trị ví dụ cần được thay bằng thông tin vừa ghi.

| Tên | Giá trị |
| --- | --- |
| `AURA_D1_ID` | Database ID của `auramusic-db` |
| `AURA_ORIGIN` | URL HTTPS của Worker, ví dụ `https://auramusic.tenban.workers.dev`, không thêm đường dẫn |

Để dùng bản cá nhân, bỏ trống hoặc xóa biến `AURA_R2_BUCKET` trong phần Builds. Khóa Google và YouTube sẽ được thêm riêng ở bước 4.

Trong **Settings → Builds**, sửa lệnh triển khai trước khi chọn nhánh. Giữ nguyên lệnh cho môi trường thử nghiệm hoặc tắt **Enable Preview Builds** nếu bạn chỉ cần bản chính. Chỉ dùng lệnh triển khai dưới đây cho Production.

| Mục | Điền |
| --- | --- |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npm run deploy:cf` |
| Production branch | `aura/personal` |

Lưu cấu hình. Mỗi lần đẩy mã mới lên nhánh Production sẽ kích hoạt triển khai. Nếu sau này bạn gộp nhánh này vào `main`, có thể chuyển Production branch về `main` sau khi kiểm tra mã đã gộp.

## 3. Chạy bản mới

Trong **Deployments**, kiểm tra bản dựng mới nhất dùng đúng nhánh ở trên. Nếu chưa có, dùng tùy chọn tạo bản dựng mới của nhánh đó nếu có, hoặc đẩy một commit mới lên nhánh đã chọn. Nút **Retry build** trong lần lỗi cũ trên `main` sẽ không giúp chuyển sang mã mới.

Khi dùng `npm run deploy:cf`, Wrangler kiểm tra gói, áp dụng các thay đổi cấu trúc D1 còn thiếu rồi triển khai Worker với một liên kết D1 tên `DB`. Với cơ sở dữ liệu đã có nội dung, hãy sao lưu trước khi nâng cấp. Nếu lỗi ở bước D1, kiểm tra Database ID, tài khoản và quyền sửa D1 của build token. Nếu log có `BUCKET`, kiểm tra lại nhánh và biến `AURA_R2_BUCKET` ở bước 2.

Khi **Deploying** hoàn tất, mở URL ở bước 1 và thử phát một bài mẫu. Có thể nghe ở chế độ khách trước khi đăng nhập Google.

## 4. Đăng nhập Google và ghép điện thoại

1. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview), chọn dự án AURA. Nếu cần khởi tạo, chọn **Get started**, điền tên **AURA Music**, email hỗ trợ và email liên hệ. Chọn **External** nếu dùng Gmail cá nhân. Khi ứng dụng đang ở chế độ Testing, thêm Gmail thử nghiệm trong **Audience → Test users**.
2. Vào [Clients](https://console.cloud.google.com/auth/clients) → **Create client → Web application**, đặt tên **AURA Music Web**. Trong **Authorized redirect URIs → Add URI**, dán URL ở bước 1 và nối thêm `/api/auth/callback`. Ví dụ `https://auramusic.tenban.workers.dev/api/auth/callback`. Giữ đúng tên miền, không có dấu gạch chéo ở cuối. Luồng này không yêu cầu JavaScript origins. Chọn **Create**, lưu Client ID và Client Secret ở nơi riêng tư.
3. Quay lại **Workers & Pages → auramusic → Settings → Variables and Secrets → Add**. Chọn kiểu **Secret**, thêm từng biến `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` bằng hai giá trị tương ứng. Nếu chỉ mình bạn đăng nhập, thêm Secret `AURA_OWNER_EMAIL` bằng địa chỉ Gmail của bạn. Biến này giới hạn tài khoản Google và các thiết bị ghép với tài khoản đó. Người có đường dẫn vẫn có thể nghe ở chế độ khách và xem hồ sơ công khai. Sau khi đổi địa chỉ, hãy đăng nhập và ghép điện thoại lại. Lưu và triển khai thay đổi. Giữ các khóa ngoài GitHub, nhật ký bản dựng và ảnh chụp.
4. Nếu muốn tìm trên YouTube, bật [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com), [tạo khóa](https://console.cloud.google.com/apis/credentials) giới hạn cho API đó rồi thêm Secret `YOUTUBE_API_KEY` ở cùng nơi. Nếu từng chia sẻ khóa, hãy thay trên các máy chủ đang dùng rồi thu hồi khóa cũ.
5. Trên điện thoại mở web mới, đăng nhập Google, tạo hồ sơ rồi vào **Cá nhân → Kết nối Android → Tạo mã kết nối**. Trong AURA Music Android 1.4.2, vào **Cá nhân → Kết nối AURA**, dán mã, kiểm tra tên miền rồi kết nối. Thử thích một bài trên web và kiểm tra lại trên điện thoại. Giữ mã ghép riêng tư.

## 5. Kiểm tra trên hai thiết bị

- Trên web mở một bài có sẵn, chọn **Thêm vào danh sách** rồi **Tạo và thêm**. Trên APK 1.4.2, mở danh sách phát của tài khoản vừa ghép. Bản APK này phát được danh sách đó. Hãy chỉnh danh sách bài có sẵn trên web vì APK 1.4.2 chỉ cho phép sửa danh sách với nhạc nghệ sĩ tải lên.
- Thích một bài trên điện thoại, mở lại **Thư viện → Yêu thích** trên web. Trong **Cá nhân → Nghe tiếp**, cập nhật để xem vị trí đã lưu. Bản thu riêng trên điện thoại và nội dung YouTube không vào danh sách bài AURA.
- Nếu sau này muốn mở đăng nhạc, hãy kiểm tra chi phí R2 trước. Chủ máy chủ cần tạo một kho riêng tư, đặt `AURA_R2_BUCKET` trong Builds bằng tên kho và thêm Secret `AURA_MODERATOR_EMAILS` cho người duyệt. Giữ kết nối với đúng kho nếu đã có tệp tải lên. Trên nhánh này, để trống tên kho sẽ tắt lưu và đọc tệp R2.

## Kiểm tra dành cho người phát triển

Để kiểm tra một bản Git sạch với Node 24, chạy `npm ci` rồi `npm run build`. Đặt hai biến của bước 2 trong môi trường cục bộ và chạy `npm run check:cf`. Lệnh kiểm tra chỉ dùng `wrangler deploy --dry-run` và D1 cục bộ. Bản dựng Git không cần tệp `.openai/hosting.json`.

Tham khảo [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Worker Secrets](https://developers.cloudflare.com/workers/configuration/secrets/) và [Google OAuth cho máy chủ web](https://developers.google.com/identity/protocols/oauth2/web-server).
