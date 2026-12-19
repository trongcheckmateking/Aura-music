# AURA Music

[Nghe ngay](https://aura-music-trong.im-trong-0113.chatgpt.site/) · [Cài trên điện thoại](https://aura-music-trong.im-trong-0113.chatgpt.site/#install)

Website tiếng Việt cho nghệ sĩ tự phát hành và người nghe tìm nhạc. Ứng dụng TypeScript dùng React và Vinext, API Worker cùng tên miền, D1 lưu hồ sơ và danh mục, R2 lưu tệp nhạc cùng ảnh.

## Luồng sử dụng

1. Khách nghe và tìm bài không cần đăng nhập. Thanh tìm kiếm hiểu chữ Việt có dấu và không dấu.
2. Người dùng chọn Đăng ký, xác thực qua ChatGPT và tạo hồ sơ AURA. Mỗi định danh có một tên người dùng duy nhất. Nghệ danh, tiểu sử và ảnh có thể thay đổi.
3. Người đăng chọn WAV PCM, FLAC hoặc MP3, thêm bìa tùy chọn, đặt tên và thể loại, xác nhận quyền phát. Các phần tải lên có kích thước 5 MiB. Bài mới chờ người kiểm duyệt phê duyệt trước khi xuất hiện công khai. Hạn mức mỗi tài khoản là 100 bài, 1 GiB âm thanh và 4 lượt tải dở. Mỗi bài dài từ 1 giây tới 2 giờ và không quá 300 MiB.
4. Có thể chia sẻ đường dẫn riêng của bài hát hoặc nghệ sĩ. Nút tim lưu bài vào thư viện cá nhân. Chỉ chủ bài được xóa bài. Báo cáo của người nghe được ghi trong bảng reports, cần có người vận hành kiểm tra và giải quyết.
5. Bản thu được phát trực tiếp, hỗ trợ yêu cầu HTTP Range. Kiểm tra phần đầu tệp và thông số kỹ thuật không chứng minh lịch sử mã hóa, quyền tác giả hay chất lượng thiết bị phát.

## Cài ứng dụng và nghe khi khóa máy

- Mở AURA trong trình duyệt trên điện thoại rồi chọn **Cá nhân → Cài AURA Music**. Nếu đang ở trình duyệt trong ứng dụng chat, mở link bằng Chrome hoặc Safari trước.
- Android dùng Chrome. Chọn **Cài đặt** khi được đề nghị hoặc chọn cài ứng dụng từ menu trình duyệt. iPhone dùng Safari, chọn **Chia sẻ → Thêm vào Màn hình chính**, bật **Mở dưới dạng ứng dụng web** nếu có, rồi chọn **Thêm**.
- Khởi chạy từ biểu tượng AURA, chạm phát và khóa màn hình. AURA dùng một phần tử audio duy nhất. Trình duyệt có Media Session sẽ nhận tên bài, nghệ sĩ, bìa, thời lượng và thao tác phát, dừng, chuyển bài, tua. Hệ điều hành chọn nút hiển thị. Tắt hẳn ứng dụng sẽ ngừng phát. Nếu máy giới hạn Web Audio khi chạy nền, hãy tắt EQ và mở lại AURA để thử đường phát trực tiếp.
- Trong ứng dụng đã cài, mở **Thư viện → Tải về** và đợi báo đã lưu 9 bài. Tắt mạng, mở lại AURA và phát thử một bài. Nút thùng rác trong Thư viện gỡ các tệp tải về. Thiết bị có thể tự dọn dữ liệu trình duyệt khi thiếu dung lượng. Nhạc do người dùng đăng cần mạng.
- `public/sw.js` chỉ lưu sẵn trình phát ngoại tuyến và các tài nguyên công khai đi kèm. Những yêu cầu đăng nhập, API và dữ liệu cá nhân được chuyển thẳng cho mạng. Cache nhạc chỉ được tạo dữ liệu khi người dùng chọn tải về. Tăng phiên bản SHELL khi thay đổi tài nguyên lưu sẵn.

## Giao diện và phát nhạc

- Nền đen OLED (#000000) là mặc định. Nhấn biểu tượng mặt trời để đổi sang nền trắng (#ffffff), nhấn mặt trăng để đổi lại. Lựa chọn lưu tại `aura:theme` trong trình duyệt và áp dụng cho các thẻ AURA cùng nguồn. Khi trình duyệt chặn lưu trữ, vẫn đổi màu được cho trang đang mở.
- `app/layout.tsx` đọc lựa chọn trước khi vẽ trang. `app/theme-toggle.tsx` cập nhật màu khi thao tác. `app/timeline.tsx` theo dõi riêng vị trí phát của cùng một phần tử audio cho thanh dưới và cửa sổ Đang phát.
- Khi kiểm tra giao diện, thử chuyển màu lúc đang nghe, tua trong cửa sổ Đang phát, tải lại để kiểm tra lựa chọn màu, rồi thử ở chiều rộng 320, 375, 414 và 1024 px.

## Chỉnh âm thanh

Nhấn **EQ** ở thanh phát, chọn một trong năm cấu hình hoặc kéo các dải EQ. Biểu tượng nguồn bật và tắt bộ lọc để so sánh, **Đặt lại** đưa tất cả các dải về 0 và tắt EQ. Mặc định trình duyệt phát trực tiếp. Trạng thái gần nhất lưu tại `aura:studio:1` trên trình duyệt. Không thay đổi tệp trên máy chủ.

- `dsp/lib.rs` chạy 10 bộ lọc đỉnh và một bộ lọc tăng trầm 105 Hz. Hệ số thay đổi trong khoảng 24 ms. Mức bù được ước lượng từ đáp ứng tổng hợp để giảm nguy cơ quá tải. Bộ lọc xử lý hai kênh theo tần số của AudioContext. Bật EQ có thể làm giảm âm lượng chung. Tắt EQ sẽ bỏ qua bộ lọc, trình duyệt vẫn có thể đổi tần số lấy mẫu.
- Web tải `public/sound/aura-v1.wasm` theo nhu cầu. Với Rust có đích wasm32-unknown-unknown, dùng `bash dsp/build.sh` để biên dịch lại rồi chạy `node tests/sound.mjs`. Bản dựng web sử dụng tệp wasm đã biên dịch trong Git. Kiểm thử viết cho các khối âm thanh của AudioWorklet ở 44,1 / 48 / 96 kHz. Các phép thử tín hiệu không đo chất lượng đầu ra của tai nghe.
- Nếu trình duyệt không hỗ trợ AudioWorklet hoặc không tải được mô-đun, AURA tiếp tục phát trực tiếp. Phổ lấy từ AnalyserNode khi mở bảng EQ và đang phát, giới hạn 30 khung hình mỗi giây. Tùy chọn giảm chuyển động và giảm trong suốt được tôn trọng trên trình duyệt hỗ trợ.

## Mã nguồn

- app/page.tsx, dialogs.tsx, globals.css chứa giao diện và trình phát cố định.
- lib/client.ts xử lý tải lên, chia phần, chuẩn hóa ảnh và yêu cầu API.
- app/api/[...path]/route.ts chuyển các yêu cầu cho server/api.ts. server/audio.ts đọc thông số bản thu và phân tích khoảng byte.
- drizzle/0001_music.sql khởi tạo artists, songs, favorites, reports. Không tạo bảng trong request.
- lib/music.ts và public/music chứa chín bản thu minh họa tự tạo và bìa nhạc. Các nghệ sĩ mẫu là hư cấu.
- Các quyền ghi dùng định danh do cổng đăng nhập của Sites xác thực. Không triển khai Worker rời trên Internet mà chưa thay thế lớp xác thực này. Không chấp nhận header định danh do khách tự đặt. Không lưu email hoặc mật khẩu.

## Phát triển và kiểm tra

Dùng Node 24 và FFmpeg có libmp3lame cùng libwebp. Mã nguồn công khai tách khỏi tệp âm thanh, ảnh bìa và cấu hình triển khai thật. Lệnh local-demo tạo âm thử tổng hợp và ảnh màu đơn giản có đúng định dạng trên máy, chỉ ghi các tệp còn thiếu. Cấu hình local-only dành cho thử nghiệm, không gắn với dịch vụ xác thực của bản công khai.

Khởi tạo D1 cục bộ một lần trước lần chạy đầu. Chạy từng lệnh trong thư mục gốc.

```sh
npm ci
node scripts/local-demo.mjs
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_music.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_safety.sql
npm run dev
```

Chạy các kiểm thử sau ở thư mục gốc. Các bài test thực hiện hai đăng ký giả lập, tải nhạc nhiều phần, tìm kiếm, so sánh byte âm thanh, tua, kiểm tra quyền sở hữu và xóa. Cơ sở dữ liệu và tệp thử nằm trong môi trường Miniflare tạm thời, tách biệt khỏi dữ liệu phát hành.

```sh
npx tsc --noEmit
node --test tests/pwa.mjs tests/request-policy.mjs tests/optics.mjs
node tests/glass-contrast.mjs
node tests/sound.mjs
node --import ./scripts/sites-env.mjs tests/release.mjs
node --import ./scripts/sites-env.mjs tests/release.mjs --built
```

Bản --built cần npm run build trước. Khi cập nhật schema, thêm migration đánh số tiếp theo. Không sửa migration đã áp dụng.

## Vận hành

Cần cấu hình người kiểm duyệt để nhận bài mới. Xem [hướng dẫn vận hành](docs/STORE-READINESS.md). Không có dịch vụ nhận diện bản quyền, kiểm duyệt tự động, thu phí hay chia doanh thu. Trước khi mở rộng cần tổ chức xử lý báo cáo, giới hạn tải tổng, theo dõi chi phí, sao lưu và thỏa thuận phân phối với nghệ sĩ. Trình duyệt cần hỗ trợ định dạng tương ứng. Tệp được phát ở chất lượng gốc và có thể được lưu lại bởi bên nhận.

### AURA Glass và chế độ khách

- Cảm hứng từ [giới thiệu Liquid Glass của Apple](https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/): lớp điều khiển nổi, bắt sáng theo ngữ cảnh, chuyển động bằng thao tác. AURA dùng tông mint, CSS compositing và một dải khúc xạ SVG chỉ lấy màu từ bìa đang phát. Không sao chép hình Apple hay mô phỏng bộ dựng iOS.
- Duyệt, tìm, phát và lưu tối đa 40 bài bằng chế độ khách. Chỉ ID bài yêu thích lưu trong trình duyệt; danh mục tra lại các ID để chỉ hiển thị bản thu đang công khai. Thư viện đã đăng nhập là riêng, không tự nhập hay ghi đè từ thư viện khách.

### Giao diện Khám phá

- Phần Tiêu điểm và chú thích trên bìa dùng kính màu theo ảnh. Phối màu sáng và tối nằm trong `app/discover.css`, dựa trên [hướng dẫn về các lớp kính của ColorME](https://colorme.vn/blog/liquid-glass-la-gi-hieu-ung-kinh-kieu-apple-cach-tao-bang-css). Trên trình duyệt thiếu bộ lọc phông nền, bề mặt chuyển sang màu đặc.
- `Spotlight` trong `app/liquid-glass.tsx` nhận thao tác vuốt ngang trên vùng ảnh hoặc chữ. Thay đổi tiêu điểm không đổi hàng chờ và không tự phát nhạc. Phản sáng dùng biến CSS cập nhật theo khung hình và tắt khi người dùng yêu cầu giảm chuyển động.
- Chạy `node tests/glass-contrast.mjs` để kiểm tra phối màu mô phỏng trên nền rất sáng và rất tối. Kiểm tra thêm bằng mắt với ảnh bìa thực tế vì độ chói thay đổi theo vị trí và bộ lọc của trình duyệt.

### Kính và chuyển động

- Mở **Cá nhân → Kính và chuyển động** để xem trước độ trong với ảnh của bài đang chọn. Mặc định 70%. Thanh này điều chỉnh sắc độ, độ mờ và cường độ khúc xạ. Tên bài vẫn nằm trên một lớp riêng. Tùy chọn chỉ lưu trong trình duyệt ở `aura:material`. Thiết lập giảm chuyển động và giảm độ trong của hệ điều hành được ưu tiên nếu trình duyệt hỗ trợ.
- Lấy cảm hứng từ các phần về ánh sáng, phản hồi khi chạm và chuyển động đàn hồi trong [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) và phần trình phát thu nhỏ trong [Build a UIKit app with the new design](https://developer.apple.com/videos/play/wwdc2025/284/). Phiên bản web dùng hai lò xo điều khiển viên kính, Web Animations cho trình phát và lớp ảnh riêng để khúc xạ viền.
- Cách dùng trường dịch chuyển theo hai trục tham khảo [Liquid Glass in the Browser](https://kube.io/blog/liquid-glass-css-svg/). AURA tính biên theo kích thước của từng tấm kính rồi lưu đệm bản đồ. Lớp SVG chỉ chứa bản sao của ảnh hiển thị. Khung hình khi kéo tab không cần vẽ lại bản đồ.
- Chạy `node --test tests/optics.mjs` trên Node 24 để kiểm tra chuyển động theo thời gian, đổi hướng và độ cong viền. `node tests/glass-contrast.mjs` kiểm tra mô hình màu tại 101 mức cho cả hai giao diện. Cần kiểm tra riêng trên điện thoại để đo tốc độ khung hình thực.

## Bộ nhớ đệm và tìm kiếm

Danh mục công khai cho khách có thời gian lưu 30 giây trên trình duyệt và 60 giây trên CDN. Dữ liệu cá nhân và danh sách lưu riêng dùng private, no-store. Sau khi gỡ, ẩn hay xóa bài, danh mục có thể còn kết quả tối đa 60 giây. Metadata ảnh và bản thu theo UUID có hạn 45 giây mỗi isolate, tối đa 1.024 mục. TTL HTTP chỉ dùng phần thời gian còn lại. Các isolate khác có thể tiếp tục trả nội dung đã ẩn trong tối đa khoảng 45 giây. Dữ liệu đã phát hoặc đã tải về máy cần được xử lý riêng. Không bật quy tắc CDN ghi đè Vary, TTL hay kiểm tra phiên.

Migration 0004 lập chỉ mục FTS5 cho dữ liệu cũ và duy trì bằng trigger. Tìm theo tiền tố của từng từ đã chuẩn hóa không dấu. Dùng after từ phản hồi trước để tải tiếp. Chỉ bật AURA_DEMO=1 khi muốn trộn bản mẫu vào danh mục đã có nhạc.
