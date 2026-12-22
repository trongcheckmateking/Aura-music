# AURA Music 1.4.2 · Máy chủ riêng và Android

Nếu đã kết nối Worker `auramusic` với GitHub, hãy [làm theo hướng dẫn Cloudflare trên Dashboard](CLOUDFLARE-GIT.md). Trình cài dưới đây dành cho người muốn tạo một Worker mới.

Bạn có thể nghe 9 bản mẫu và nhạc đã chọn trên điện thoại ngay sau khi cài APK. Để tìm nhạc trực tuyến và đồng bộ, chỉ chủ dự án cần thiết lập máy chủ một lần. Người nghe cần địa chỉ web, hoặc mã do chính họ tạo sau khi đăng nhập.

## 1. Chuẩn bị trên máy tính

- Cài Node.js 24 từ https://nodejs.org/ nếu chưa có. Mở lại Terminal sau khi cài.
- Đăng nhập https://dash.cloudflare.com/ và chọn đúng tài khoản. Vào Workers & Pages, tạo hoặc xem tên miền con dạng `tenban.workers.dev`. Trong mục Your subdomain, ghi lại đúng tên miền con của tài khoản. Mở R2 Object Storage, chọn Overview và kích hoạt nếu tài khoản chưa dùng R2. Trình cài tự tạo kho tệp và cơ sở dữ liệu. Xem điều kiện thanh toán, giới hạn và cảnh báo chi phí trước khi bật dịch vụ.
- Với **gói ZIP máy chủ đã biên dịch**, giải nén vào một thư mục riêng. Trên Windows, nhấp đúp `CAI-DAT.cmd`. Bạn cũng có thể mở thư mục có `setup.mjs`, nhấn vào thanh đường dẫn, gõ `cmd` và nhấn Enter. Chạy lệnh sau.

```sh
node setup.mjs
```

Trình cài tải Wrangler theo tệp khóa npm lần đầu. Gói này đã có web, Worker, 11 migration và 9 bản mẫu. Bạn không cần Git, FFmpeg hay Android Studio để triển khai gói này.

Nếu dùng **mã nguồn GitHub**, chọn nhánh `aura/reliability-catalog-and-pwa`. Cần Node 24, npm và FFmpeg có MP3, WebP. Trong thư mục gốc, chạy `npm ci` rồi `node scripts/setup-cloud.mjs`. Mẫu từ lệnh phát triển dùng âm thử tổng hợp. Gói ZIP có sẵn các bản hòa tấu của APK.

## 2. Đưa web lên tài khoản của bạn

Nếu đã triển khai trước đó, sao lưu rồi chép thư mục `.aura` cũ vào đúng thư mục có `setup.mjs` để giữ nguyên máy chủ.

1. Trong menu chọn **1**, đăng nhập và cấp quyền cho Wrangler trong trình duyệt của bạn.
2. Chọn **2**, nhập đúng tên miền con, ví dụ `trongmusic.workers.dev`. Không thêm https, tên Worker hay dấu gạch chéo. Kiểm tra đúng tài khoản, gõ `AURA` nếu đồng ý triển khai. Xác nhận các migration mới khi Wrangler hỏi. Trình cài tạo Worker công khai, D1 riêng và R2 riêng tư. Không cần mở R2 công khai.
3. Chọn **3** để xem URL web và đường dẫn chuyển hướng Google. So sánh URL thật Wrangler trả về với URL cấu hình. Nếu sai tên miền, chỉnh `vars.AURA_ORIGIN` trong `.aura/worker.json` theo URL thật rồi chọn **2** để triển khai lại.
4. Mở URL mới bằng trình duyệt. Thử phát một bản mẫu trước khi cài khóa. Sao lưu thư mục `.aura` ở nơi riêng tư. Lần cập nhật tiếp theo cần giữ nguyên tệp này để dùng lại D1 và R2. Không lưu khóa API trong đó.

Đây là kho mới. Website hiện tại trên chatgpt.site và các tệp cũ được giữ nguyên. Phiên, yêu thích, tài khoản hay bản thu trên máy chủ cũ không tự chuyển qua. Cần có bản xuất dữ liệu, đối chiếu quyền và ánh xạ tài khoản an toàn trước khi di chuyển kho cũ.

## 3. Bật đăng nhập Google và tìm nhạc

### Tạo thông tin đăng nhập cho web

1. Mở [Google Auth Platform](https://console.cloud.google.com/auth/overview). Trong thanh trên cùng, chọn đúng dự án AURA Music từng dùng cho YouTube. Nếu đã thiết lập màn hình xin phép của dự án, giữ cấu hình phù hợp rồi chuyển đến bước 3.
2. Vào **Branding → Get started**. Điền tên ứng dụng **AURA Music** và Gmail hỗ trợ của bạn. Ở **Audience** chọn **External** để thử bằng Gmail cá nhân. Nhập email liên hệ, đọc chính sách, xác nhận nếu đồng ý rồi chọn **Create**. Nếu ứng dụng ở chế độ Testing, vào [Audience](https://console.cloud.google.com/auth/audience) → **Test users → Add users**, thêm Gmail dùng thử và lưu.
3. Mở [Clients](https://console.cloud.google.com/auth/clients) → **Create client → Web application**. Đặt tên **AURA Music Web**. Chính máy chủ web nhận phản hồi Google rồi ghép với Android. Không cần tạo OAuth client Android cho luồng này.
4. Trong **Authorized redirect URIs**, bấm **Add URI**. Quay lại trình cài, chọn **3** rồi sao chép nguyên dòng bắt đầu bằng https và kết thúc bằng `/api/auth/callback`. Dán dòng này vào Google, không thêm dấu gạch chéo cuối. Để trống **Authorized JavaScript origins** nếu client mới chỉ dùng cho AURA. Dùng URL của Worker vừa triển khai.
5. Chọn **Create**, lưu ngay **Client ID** và **Client Secret** ở nơi riêng tư. Có thể tải JSON khi Google hiển thị. Giữ tệp đó ngoài thư mục dự án. Không gửi hai giá trị vào chat hoặc đăng lên GitHub.
6. Trở về cửa sổ trình cài, chọn **4**. Đợi Wrangler hỏi lần đầu rồi dán giá trị Client ID và nhấn Enter. Khi thấy lời nhắc cho Client Secret, dán giá trị Secret và nhấn Enter. Không nhập tên biến, dấu bằng hay cả nội dung tệp JSON. Dữ liệu nhập được ẩn.
7. Mở URL web mới từ mục **3**. Nhấn **Đăng nhập**, chọn Gmail thử nghiệm và tạo hồ sơ. Đăng xuất rồi vào lại. Mục **6** chỉ kiểm tra máy chủ đã nhận cấu hình Google, bạn cần đăng nhập trên trình duyệt để xác nhận hoạt động với tài khoản thật.

### Tùy chọn cho máy chủ riêng

- **5 → 3** đặt `YOUTUBE_API_KEY`. Khóa của web cũ không chuyển sang. Trong [Google Cloud](https://console.cloud.google.com/apis/credentials), tạo khóa mới giới hạn cho [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) đã bật. Chọn **6** để thử một lượt tìm thật, có tính vào hạn mức. Đổi khóa cũ đã chia sẻ sau khi thay trên mọi máy chủ đang dùng.
- **5 → 4** đặt `AURA_MODERATOR_EMAILS`. Nhập Gmail đã xác minh của người duyệt. Có thể dùng chính Gmail đăng nhập của bạn. Khi chưa có người duyệt, máy chủ từ chối nhận bài mới.
- **5 → 1** và **5 → 2** lần lượt cập nhật riêng Google Client ID và Client Secret. Đừng nhập khóa YouTube vào hai mục này.
- Chỉ nhạc AURA có quyền phù hợp mới được dùng để tải album và phát nền. YouTube dùng trình phát trực tuyến có hiển thị. Nếu chưa bật tìm kiếm, vẫn có thể nghe các gợi ý và dùng liên kết.

## 4. Ghép Android với web

1. Cài APK thử nghiệm 1.4.2 trên Android 8 trở lên. Nếu có bản 1.3.0 hoặc 1.4.1 ký bằng khóa thử khác, Android có thể từ chối cập nhật. Giữ nguyên bản cũ nếu còn dữ liệu cần lưu. Gỡ ứng dụng sẽ làm mất liên kết tệp, cài đặt, mục yêu thích cục bộ và bản tải riêng trong ứng dụng.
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
- https://developers.google.com/workspace/guides/configure-oauth-consent
