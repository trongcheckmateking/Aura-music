# AURA Music 1.4.1 · Máy chủ riêng và Android

Bạn có thể nghe 9 bản mẫu và nhạc đã chọn trên điện thoại ngay sau khi cài APK. Để tìm nhạc trực tuyến và đồng bộ, chỉ chủ dự án cần thiết lập máy chủ một lần. Người nghe cần địa chỉ web, hoặc mã do chính họ tạo sau khi đăng nhập.

## 1. Chuẩn bị trên máy tính

- Cài Node.js 24 từ https://nodejs.org/ nếu chưa có. Mở lại Terminal sau khi cài.
- Đăng nhập https://dash.cloudflare.com/ và chọn đúng tài khoản. Vào Workers & Pages, tạo hoặc xem tên miền con dạng `tenban.workers.dev`. Mở R2 Object Storage và kích hoạt nếu tài khoản chưa dùng R2. Xem điều kiện thanh toán, giới hạn và cảnh báo chi phí trước khi bật dịch vụ.
- Với **gói ZIP máy chủ đã biên dịch**, giải nén vào một thư mục riêng. Trên Windows, mở thư mục có `setup.mjs`, nhấn vào thanh đường dẫn, gõ `cmd` và nhấn Enter. Chạy lệnh sau.

```sh
node setup.mjs
```

Trình cài tải Wrangler theo tệp khóa npm lần đầu. Gói này đã có web, Worker, 11 migration và 9 bản mẫu. Bạn không cần Git, FFmpeg hay Android Studio để triển khai gói này.

Nếu dùng **mã nguồn GitHub**, chọn nhánh `aura/reliability-catalog-and-pwa`. Cần Node 24, npm và FFmpeg có MP3, WebP. Trong thư mục gốc, chạy `npm ci` rồi `node scripts/setup-cloud.mjs`. Mẫu từ lệnh phát triển dùng âm thử tổng hợp. Gói ZIP có sẵn các bản hòa tấu của APK.

## 2. Đưa web lên tài khoản của bạn

1. Trong menu chọn **1**, đăng nhập và cấp quyền cho Wrangler trong trình duyệt của bạn.
2. Chọn **2**, nhập đúng tên miền con, ví dụ `trongmusic.workers.dev`. Không thêm https, tên Worker hay dấu gạch chéo. Kiểm tra đúng tài khoản, gõ `AURA` nếu đồng ý triển khai. Xác nhận các migration mới khi Wrangler hỏi. Trình cài tạo Worker công khai, D1 riêng và R2 riêng tư. Không cần mở R2 công khai.
3. Chọn **3** để xem URL web và đường dẫn chuyển hướng Google. So sánh URL thật Wrangler trả về với URL cấu hình. Nếu sai tên miền, chỉnh `vars.AURA_ORIGIN` trong `.aura/worker.json` theo URL thật rồi chọn **2** để triển khai lại.
4. Mở URL mới bằng trình duyệt. Thử phát một bản mẫu trước khi cài khóa. Sao lưu thư mục `.aura` ở nơi riêng tư. Lần cập nhật tiếp theo cần giữ nguyên tệp này để dùng lại D1 và R2. Không lưu khóa API trong đó.

Đây là kho mới. Website hiện tại trên chatgpt.site và các tệp cũ được giữ nguyên. Phiên, yêu thích, tài khoản hay bản thu trên máy chủ cũ không tự chuyển qua. Cần có bản xuất dữ liệu, đối chiếu quyền và ánh xạ tài khoản an toàn trước khi di chuyển kho cũ.

## 3. Bật đăng nhập và nguồn nhạc

Đăng nhập Google là phần cần cho đồng bộ. Hai nguồn nhạc bật độc lập. Dùng menu **5** nếu mới có một thông tin. Khi có đủ bốn thông tin, dùng **4** và nhập từng giá trị vào lời nhắc ẩn của Wrangler. Không gửi khóa vào chat, đưa lên GitHub hay ghi vào APK.

| Mục | Lấy ở đâu và dùng thế nào |
| --- | --- |
| GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET | Vào https://console.cloud.google.com/auth/clients và tạo hoặc chọn dự án. Hoàn thành Google Auth Platform, Branding và Audience. Nếu ứng dụng đang Testing, thêm Gmail của bạn và người thử vào Test users. Tạo OAuth Client loại **Web application**. Dán nguyên URI từ mục 3 vào **Authorized redirect URIs**, gồm cả `/api/auth/callback`. Lưu và lấy Client ID cùng Client Secret. |
| YOUTUBE_API_KEY | Mở https://console.cloud.google.com/apis/library/youtube.googleapis.com và bật YouTube Data API v3. Tạo API key tại https://console.cloud.google.com/apis/credentials và giới hạn cho YouTube Data API v3. Đây là khóa phía máy chủ. Đặt hạn mức hợp lý cho dự án. |
| JAMENDO_CLIENT_ID | Đăng ký ứng dụng tại https://devportal.jamendo.com/ với URL mới. Dùng Client ID của ứng dụng. Kiểm tra điều kiện sử dụng, thương mại và ghi nguồn trước khi mở rộng. |
| AURA_MODERATOR_EMAILS | Chọn **5**, sau đó **5**. Nhập Gmail đã xác minh của người duyệt, có thể dùng Gmail của bạn. Chỉ Gmail hoặc tên miền Google Workspace đã xác minh mới được xét theo email. Khi chưa có người duyệt, máy chủ từ chối nhận bài mới. |

Chọn **6** để kiểm tra cấu hình và gửi một truy vấn thật tới mỗi nguồn đã bật. Lượt tìm dùng hạn mức của bạn. Thử đăng nhập, tạo tên người dùng trên web rồi đăng xuất và vào lại. Các cờ tại `/api/sources` chỉ cho biết máy chủ đã nhận thông tin cấu hình. Có kết quả tìm kiếm mới xác nhận khóa và hạn mức đang hoạt động.

YouTube cần trình phát hiển thị. Jamendo và YouTube chỉ dùng trực tuyến trong ứng dụng. Các API này không cấp kho nhạc thương mại toàn cầu hoặc quyền tải tùy ý. Chế độ nghe nền và tải album dành cho nhạc AURA có quyền tương ứng. Khi thiếu khóa, vẫn có thể nghe tuyển chọn, dán link hoặc mở trang gốc.

## 4. Ghép Android với web

1. Cài APK thử nghiệm 1.4.1 trên Android 8 trở lên. Nếu có bản 1.3.0 ký bằng khóa thử khác, Android có thể từ chối cập nhật. Giữ nguyên bản cũ nếu còn dữ liệu cần lưu. Gỡ ứng dụng sẽ làm mất liên kết tệp, cài đặt, mục yêu thích cục bộ và bản tải riêng trong ứng dụng.
2. Mở URL máy chủ **mới** trên Chrome của điện thoại. Đăng nhập Google, tạo hồ sơ rồi mở **Cá nhân → Kết nối Android**. Đánh dấu quyền gửi bản thu nếu muốn đăng bài bằng app. Nhấn **Tạo mã kết nối → Sao chép mã**. Mã dùng một lần trong 5 phút, tương đương quyền truy cập thư viện. Không chia sẻ mã.
3. Trong APK mở **Cá nhân → Kết nối AURA**, dán toàn bộ mã, kiểm tra tên miền hiện ra rồi kết nối. Chỉ muốn nghe ở chế độ khách thì nhập URL HTTPS thay cho mã. Sau bước này, tìm kiếm và đồng bộ dùng máy chủ được chọn. Cài APK một mình vẫn giữ địa chỉ tìm kiếm thử nghiệm cũ.
4. Mở **Thư viện → Kho nhạc và đồng bộ**. Thả tim trên máy, mở lại Thư viện web. Tạo playlist, nhấn giữ tên bài đã phát hành để thêm. Các bài mẫu hỗ trợ yêu thích và lịch sử, playlist cần bài nghệ sĩ đã duyệt. Mở lại danh sách để lấy thay đổi. Phiên thiết bị kéo dài tối đa 30 ngày. Trên web vào **Kết nối Android → Ngắt kết nối mọi điện thoại** để thu hồi.
5. Nghe một bài AURA hơn 15 giây rồi tạm dừng. Mở **Nghe tiếp** ở thiết bị kia và chọn bài. Vị trí được lưu định kỳ và khi tạm dừng nếu có mạng. Lịch sử giữ tối đa 30 bài gần nhất. Hai thiết bị phát cùng lúc có thể cập nhật cùng vị trí. Tệp riêng trên điện thoại và lượt thích khi làm khách vẫn ở thiết bị.
6. Mở **Kho nhạc AURA → Album** để lưu một bài hoặc tất cả bài được phép. Mở **Album đã lưu** khi tắt mạng. Bản tải nằm trên chính thiết bị, có thể gỡ riêng. Giữ app mở đến khi tải xong.

## 5. Đăng một bài thật và kiểm tra

- Dùng bản thu do bạn tự sáng tác và có đủ quyền. Với Android, thêm tệp FLAC, WAV PCM hoặc MP3 trong Nhạc máy. Ghép điện thoại với quyền gửi bài và cấu hình người duyệt. Mở **Kho nhạc và đồng bộ → Gửi bản thu để duyệt**, chọn bài, nhập tên và album, đọc điều khoản, xác nhận nếu đồng ý. Giữ app mở trong lúc gửi. Để chọn bìa, thể loại, giấy phép khác hoặc khôi phục tải dở, dùng **Cá nhân → Đăng nhạc** trên web.
- Trên web, người duyệt mở `/kiem-duyet`, kiểm tra quyền và duyệt bài. Mở cửa sổ ẩn danh rồi tìm bài. Kiểm tra phát, tua, album, tải về và nghe lại khi mất mạng. Tệp bị từ chối hoặc đang chờ duyệt không xuất hiện công khai.
- Trước khi phát hành rộng rãi, hoàn thiện các mục còn trống trong chính sách, kiểm tra bản quyền và sao lưu, thử thiết bị thật, cấu hình khóa ký lâu dài. Bản hiện tại dành cho thử nghiệm.

## Khắc phục nhanh

| Dấu hiệu | Cách kiểm tra |
| --- | --- |
| Lỗi redirect_uri_mismatch | So khớp nguyên URI ở mục 3 với Google Cloud, kể cả giao thức, tên miền và đường dẫn. |
| R2 chưa sẵn sàng | Kích hoạt R2 ở đúng tài khoản, chạy lại mục 2 với thư mục .aura cũ. Nếu tạo tài nguyên bị ngắt giữa chừng, đối chiếu D1 và R2 với .aura/worker.json trước khi chạy lại. |
| Android từ chối mã | Dùng máy chủ mới, kiểm tra HTTPS, tạo mã mới và nhập cả chuỗi. Mỗi lần tạo mã sẽ thay mã chưa sử dụng trước đó. |
| Có kết quả nhưng video không phát | Kiểm tra giới hạn vùng, tài khoản hoặc quyền nhúng. Dùng nút mở trên dịch vụ gốc. |
| Không thấy mục đăng nhạc | Kiểm tra người duyệt, ghép lại với quyền gửi bản thu và mở lại màn hình kết nối. |
| Cần cập nhật mã nguồn | Giữ cấu hình .aura của đúng máy chủ, sao lưu D1 và R2 trước. Chạy mục 7 rồi mục 2. |

Tài liệu chính thức

- https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/d1/reference/migrations/
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/youtube/terms/developer-policies
- https://devportal.jamendo.com/api_terms_of_use
