# AURA Music

**Bản cá nhân trên nhánh `aura/personal` dùng Workers và D1.** [Cấu hình Cloudflare và đăng nhập Google trên Dashboard](docs/CLOUDFLARE-GIT.md). Giữ Worker hiện có. Bỏ qua đăng ký R2 và trình cài ZIP.

**Bản 1.4.2** · [Cài máy chủ Cloudflare riêng và ghép Android](docs/INDEPENDENT.md) · Dùng Node 24 và chạy `node scripts/setup-cloud.mjs` sau khi cài các công cụ phát triển bên dưới. Gói máy chủ biên dịch sẵn có trình cài riêng `node setup.mjs`.

[Web thử nghiệm cũ](https://aura-music-trong.im-trong-0113.chatgpt.site/) · [Cài trên điện thoại](https://aura-music-trong.im-trong-0113.chatgpt.site/cai-dat)

Website tiếng Việt cho nghệ sĩ tự phát hành và người nghe tìm nhạc. Ứng dụng TypeScript dùng React và Vinext, API Worker cùng tên miền, D1 lưu hồ sơ và danh mục, R2 lưu tệp nhạc cùng ảnh.


## Hai nguồn trong Khám phá

- **AURA Originals** dùng danh mục đã duyệt. Người nghe có thể dùng EQ, danh sách phát và lưu từng bài hoặc cả album trong Thư viện. Khi danh mục trống, AURA dùng bộ mẫu để nghe thử.
- **YouTube** mở trình phát chính thức. Nguồn này chỉ dùng trực tuyến, tách khỏi danh sách phát, lượt nghe, kho nhạc và bộ nhớ ngoại tuyến của AURA.
- Chọn nguồn và gõ tên không dấu để lọc tuyển chọn. Có thể dán liên kết chia sẻ vào ô tìm kiếm. Khi có cấu hình phía máy chủ, chọn **Tìm tại đây** hoặc nhấn Enter để gửi truy vấn đến nguồn đã chọn. **Tìm trên** mở trang của dịch vụ. Quyền phát phụ thuộc bản nhạc, khu vực và thiết bị.

Xem [cách bật tìm kiếm và kiểm soát hạn mức](docs/SOURCES.md).

## Ứng dụng Android

[AURA Music 1.4.2](android/README.md) cài song song với Mint 1.2.0 trên Android 8+. Ứng dụng phát nhạc máy và chín bản mẫu, hỗ trợ nghe nền, điều khiển màn hình khóa, EQ và hẹn giờ. Kết nối máy chủ tại **Cá nhân → Kết nối AURA**. Chọn **Nhạc online** để dùng trình phát chính thức của YouTube. Tìm bằng tên dùng chung API AURA với web. Bản thử trên GitHub Actions dùng khóa ký tạm, cần khóa riêng ổn định khi phát hành.

## Nghe và quản lý nhạc

- **Khám phá** gom bài theo thể loại phổ biến hoặc theo nghệ sĩ ở mục Tuyển tập, kèm Thịnh hành trong 7 ngày và Góc Lossless. Nhãn chi tiết và tâm trạng vẫn được lưu khi đăng bài. Người duyệt phải xác minh nguồn FLAC hoặc WAV trước khi bài vào góc này. Phổ tần là công cụ hỗ trợ. Thông số tệp không chứng minh lịch sử mã hóa hay bản quyền.
- **Thư viện** lưu tối đa 40 mục yêu thích của khách trên thiết bị. Khi đã có hồ sơ, bạn có thể tạo 30 danh sách riêng, mỗi danh sách 100 bản phát hành, và theo dõi tối đa 500 nghệ sĩ. Từ trang bài hát hoặc hộp chất lượng phát, chọn “Thêm vào danh sách”. Trong Thư viện, chọn tên playlist để đổi tên, đổi thứ tự và bỏ bài.
- **Cá nhân** cho phép đăng ký bằng cổng đăng nhập hiện tại, chỉnh hồ sơ, gửi nhạc và xem thống kê tại `/thong-ke`. Chủ bài có thể xem lý do ở `/tai-khoan`, xóa bản từ chối, gửi bản mới hoặc khiếu nại. Yêu cầu bản quyền có biểu mẫu riêng tại `/ban-quyen`.
- Định dạng nguồn gồm FLAC, WAV PCM và MP3. Mỗi bản dài 1 giây đến 2 giờ. Mỗi tài khoản có tổng cộng 300 MB nhạc gốc (300.000.000 byte) kể cả bản nháp, tối đa 100 bản và 4 bản nháp. Khi mất mạng, chọn lại cùng tệp với cùng thông tin trong 24 giờ trên cùng trình duyệt. Ứng dụng so khớp mã băm từng phần 5 MiB và kiểm tra tiến độ với D1 trước khi gửi tiếp. Nếu trình duyệt chặn lưu bộ nhớ cục bộ, chức năng tiếp tục sau khi tải lại trang có thể không hoạt động.
- Đường dẫn công khai là `/bai/[id]`, `/nghe-si/[handle]` và `/tim/[q]`. Các liên kết cũ như `#song/…` và `#@…` được chuyển ở trình duyệt. Hình và tiêu đề chia sẻ được tạo phía máy chủ cho nội dung công khai.
- Ứng dụng đo thời gian phát, loại trừ khoảng tua. Máy chủ yêu cầu phiên bắt đầu ít nhất 30 giây trước khi ghi nhận. Trong cửa sổ 30 phút mỗi bài, chỉ phiên đầu tiên trên cùng địa chỉ mạng được ghi nhận. D1 lưu khóa băm có muối, thống kê ngày theo UTC+7 và dọn khóa hết hạn khi bắt đầu lượt mới. Cách này có thể đếm thiếu người dùng chung mạng. Trình phát ngoại tuyến độc lập không gửi lượt nghe.

## Nhập danh sách, lời bài hát và hẹn giờ trên web

- Vào **Thư viện → Nhập danh sách**. Dán từng dòng dạng `Tên bài hát - Nghệ sĩ` hoặc chọn CSV, TSV, TXT mã hóa UTF-8. Tối đa 100 dòng bài hát và 512 KB. Ví dụ CSV có tiêu đề `Track Name,Artist Name(s),Duration (ms)`. Có thể dùng `Title,Artist` hoặc `Tên bài hát,Nghệ sĩ`.
- Trình duyệt tải danh mục theo từng đợt tối đa 10 trang rồi đối chiếu trên máy. Nếu còn trang, bấm **Tìm tiếp trong danh mục**. AURA bỏ dấu khi so tên bài và nghệ sĩ. Khi có thời lượng, sai số cho phép là 3 giây. Hãy chọn thủ công nếu có nhiều bản hoặc thông tin chưa khớp. Bài chưa có trong AURA sẽ được bỏ qua. Mỗi bản chỉ xuất hiện một lần, theo thứ tự đầu tiên.
- Khách dùng **Phát ngay**. Người có hồ sơ có thể lưu danh sách riêng gồm những bài đã xuất bản. Chỉ tên danh sách và các mã bài đã chọn được gửi để lưu. Máy chủ kiểm tra lại quyền nghe và hạn mức trong giao dịch D1. Nếu có bài bị gỡ, hãy đối chiếu lại. Chức năng này đọc tệp đã xuất, không kết nối tài khoản Spotify, Apple Music, Tidal hoặc YouTube.
- Trong **Đang phát**, nhấn micro rồi chọn tệp `.lrc` UTF-8 tối đa 128 KB. Mốc `[00:12.50]` đánh dấu một dòng. Mốc `<00:12.50>` trong dòng đánh dấu từng từ. Chạm một dòng để tua, dùng nút −/+ để chỉnh mỗi lần 0,25 giây, nhấn giá trị để đặt lại. Ghim lời để tiếp tục đọc khi duyệt nhạc. Nút thùng rác xóa lời trên thiết bị. Chỉ dùng lời mà bạn có quyền sử dụng.
- Trong **Đang phát**, nhấn đồng hồ để chồng âm 0–12 giây, hẹn dừng khi hết bài hoặc sau 15, 30, 60 phút. Chồng âm mặc định tắt. Hẹn giờ chỉ có hiệu lực trong trang đang mở. Trình duyệt có thể trì hoãn bộ đếm khi chạy nền.
- Trình phát chính lưu chồng âm tại `aura:fade` và lời cùng độ trễ theo mã bài tại `aura:lyrics:<id>`. Trang ngoại tuyến tối giản khi tải lại lúc mất mạng vẫn dùng bộ điều khiển riêng. Không cần thêm migration hay nhà cung cấp bên ngoài cho các tính năng này.

## Quản trị dung lượng

- Xem dung lượng còn trống tại **Cá nhân → Đăng nhạc**. Kho chung cảnh báo từ 8 GB và từ chối tệp nếu thêm vào sẽ vượt 9,5 GB. Kho chung tính cả ảnh, Opus và toàn bộ tệp gốc đang tải dở.
- Tài khoản trong `AURA_ADMIN_IDS` mở **Cá nhân → Quản trị dung lượng** tại `/quan-tri` để kiểm kê R2, khóa hoặc mở đăng bài, xem lượng yêu cầu và chỉ số Cloudflare nếu đã kết nối. Quyền này độc lập với quyền kiểm duyệt.
- Cần migration `0008_storage.sql`. Xem [triển khai và chi phí](docs/DEPLOYMENT.md) để cấu hình trước khi đưa lên Cloudflare riêng. Cảnh báo yêu cầu không tự ngắt phát nhạc và không bảo đảm hóa đơn bằng 0.

## Cài ứng dụng và nghe khi khóa máy

- Mở AURA trong trình duyệt trên điện thoại rồi chọn **Cá nhân → Cài AURA**. Nếu đang ở trình duyệt trong ứng dụng chat, mở link bằng Chrome hoặc Safari trước.
- Android dùng Chrome. Chọn **Cài đặt** khi được đề nghị hoặc chọn cài ứng dụng từ menu trình duyệt. iPhone dùng Safari, chọn **Chia sẻ → Thêm vào Màn hình chính**, bật **Mở dưới dạng ứng dụng web** nếu có, rồi chọn **Thêm**.
- Khởi chạy từ biểu tượng AURA, chạm phát và khóa màn hình. Trình phát chính dùng hai phần tử audio dùng chung EQ. Media Session theo phần tử đang phát chính. Trình duyệt có Media Session sẽ nhận tên bài, nghệ sĩ, bìa, thời lượng và thao tác phát, dừng, chuyển bài, tua. Hệ điều hành chọn nút hiển thị. Tắt hẳn ứng dụng sẽ ngừng phát. Nếu máy giới hạn Web Audio khi chạy nền, hãy tắt EQ và mở lại AURA để thử đường phát trực tiếp.
- Bấm nút chất lượng trên trình phát để chọn **Gốc** hoặc **Tiết kiệm dữ liệu**. Bản Opus cần được đính kèm khi duyệt và có hỗ trợ giải mã. Nếu thiếu một trong hai, AURA phát bản gốc. Trình phát chuẩn bị bài tiếp trong 12–16 giây cuối nếu có thứ tự xác định. Chế độ ngẫu nhiên, lặp một bài, hẹn dừng hết bài hoặc trình duyệt báo tiết kiệm dữ liệu sẽ bỏ qua bước này. Nếu trình duyệt không cho chỉnh âm lượng hoặc phát song song, bài kế tiếp chuyển theo cách thông thường. Độ trễ còn phụ thuộc trình duyệt, cache và kết nối.
- Vào **Thư viện → Album** hoặc **Xem album** tại bài hát. Trong album, chạm biểu tượng tải từng bài hoặc **Tải cả album** để lưu các bài còn thiếu. Chọn dấu tích để gỡ một bản, hoặc xác nhận gỡ cả album. Bộ lọc **Trên máy** hiển thị số bài và dung lượng đã lưu. Danh sách phát có thể mở bằng **Xem dạng album**.
- Chạy thêm migration 0009_albums.sql trước khi cập nhật ứng dụng. Các bài đã duyệt cùng nghệ sĩ và cùng tên album được xếp theo thời điểm phát hành. Bài chưa điền tên album vẫn là đĩa đơn. Bộ mẫu **AURA Originals** giữ nguyên các bản đã lưu trên thiết bị.
- Service worker chỉ phục vụ từ cache với tài nguyên giao diện công khai và tệp đã tải. Khi mạng trở lại, phản hồi 404 của bản gốc sẽ làm bản tải bị gỡ. Nếu sửa tài nguyên lưu sẵn, tăng phiên bản SHELL trong `public/sw.js`.

## Giao diện và phát nhạc

- Nhấn giữ rồi kéo trên thanh **Khám phá – Thư viện – Cá nhân** để chuyển trang ngay khi qua mỗi mục. Thả trên thanh để chọn trang cuối, hoặc kéo hẳn lên trên thanh rồi thả để hủy. Mỗi lần kéo chỉ thêm tối đa một bước khi nhấn Quay lại. Vẫn có thể chạm, bấm hoặc dùng phím mũi tên, Home và End.
- Mở **Cá nhân → Cài đặt** kể cả khi chưa đăng nhập. Chọn tiếng Việt, Anh, Nhật, Hàn hoặc Trung giản thể. Tên bài, nghệ sĩ và nội dung người dùng được giữ nguyên. Chính sách, khu vực kiểm duyệt và một số phản hồi máy chủ hiện dùng tiếng Việt.
- Có 8 màu chủ đạo cùng bộ chọn tùy ý, chữ Inter, Roboto, Times New Roman hoặc hệ thống. Máy thiếu Times New Roman sẽ dùng phông có chân sẵn có. Inter và Roboto được phân phối kèm giấy phép trong `public/fonts`. Nút khôi phục đưa giao diện về tiếng Việt, Inter, màu bạc hà và nền đen.
- Trình duyệt lưu ba tùy chọn tại `aura:appearance:1`. Trình phát ngoại tuyến dùng lại các tùy chọn đó. Màu biểu tượng và chữ được điều chỉnh theo nền. Đổi giao diện không cần gửi dữ liệu lên máy chủ.
- Nền đen OLED (#000000) là mặc định. Nhấn biểu tượng mặt trời để đổi sang nền trắng (#ffffff), nhấn mặt trăng để đổi lại. Lựa chọn lưu tại `aura:theme` trong trình duyệt và áp dụng cho các thẻ AURA cùng nguồn. Khi trình duyệt chặn lưu trữ, vẫn đổi màu được cho trang đang mở.
- `app/layout.tsx` đọc lựa chọn trước khi vẽ trang. `app/theme-toggle.tsx` cập nhật màu khi thao tác. `app/timeline.tsx` theo dõi riêng vị trí phát của cùng một phần tử audio cho thanh dưới và cửa sổ Đang phát.
- Khi kiểm tra giao diện, thử chuyển màu lúc đang nghe, tua trong cửa sổ Đang phát, tải lại để kiểm tra lựa chọn màu, rồi thử ở chiều rộng 320, 375, 414 và 1024 px.

### Biểu tượng ứng dụng

Biểu tượng chữ A chuyển sắc dùng cho giao diện đen, favicon, cài PWA, nghe ngoại tuyến và ảnh thay thế trên màn hình khóa. Giao diện trắng dùng mặt nạ cùng đường nét, màu xanh đậm. Biểu tượng Android có vùng đệm riêng cho các hình dạng của trình khởi chạy. Có thể đóng gói lại bằng lệnh `node scripts/app-icons.mjs /duong/dan/logo.png` từ PNG vuông nền trong suốt đã được chủ dự án cung cấp. Không gửi ảnh chụp màn hình tham khảo vào mã nguồn.

## Chỉnh âm thanh

Nhấn **EQ** ở thanh phát, chọn một trong năm cấu hình hoặc kéo các dải EQ. Biểu tượng nguồn bật và tắt bộ lọc để so sánh, **Đặt lại** đưa tất cả các dải về 0 và tắt EQ. Mặc định trình duyệt phát trực tiếp. Trạng thái gần nhất lưu tại `aura:studio:1` trên trình duyệt. Không thay đổi tệp trên máy chủ.

- `dsp/lib.rs` chạy 10 bộ lọc đỉnh và một bộ lọc tăng trầm 105 Hz. Hệ số thay đổi trong khoảng 24 ms. Mức bù được ước lượng từ đáp ứng tổng hợp để giảm nguy cơ quá tải. Bộ lọc xử lý hai kênh theo tần số của AudioContext. Bật EQ có thể làm giảm âm lượng chung. Tắt EQ sẽ bỏ qua bộ lọc, trình duyệt vẫn có thể đổi tần số lấy mẫu.
- Web tải `public/sound/aura-v1.wasm` theo nhu cầu. Với Rust có đích wasm32-unknown-unknown, dùng `bash dsp/build.sh` để biên dịch lại rồi chạy `node tests/sound.mjs`. Bản dựng web sử dụng tệp wasm đã biên dịch trong Git. Kiểm thử viết cho các khối âm thanh của AudioWorklet ở 44,1 / 48 / 96 kHz. Các phép thử tín hiệu không đo chất lượng đầu ra của tai nghe.
- Nếu trình duyệt không hỗ trợ AudioWorklet hoặc không tải được mô-đun, AURA tiếp tục phát trực tiếp. Phổ lấy từ AnalyserNode khi mở bảng EQ và đang phát, giới hạn 30 khung hình mỗi giây. Tùy chọn giảm chuyển động và giảm trong suốt được tôn trọng trên trình duyệt hỗ trợ.

## Cấu trúc

- `app/page.tsx` ghép các phần trong `app/home`. Các hook phụ trách điều hướng, tài khoản, danh mục, phát và thao tác bài. `app/use-listening.ts` quản lý chất lượng, đo thời gian phát và chuẩn bị bài kế. `app/use-playback.ts` nối với Media Session.
- `server/auth.ts` xác thực tài khoản Google trên Worker riêng. Mặc định không tin tiêu đề nhận dạng từ trình duyệt. Chỉ dùng chế độ `sites` sau cổng xác thực của Sites hoặc trong kiểm thử cô lập. `server/history.ts` quản lý vị trí phát.
- `server/library.ts` xử lý playlist, theo dõi và lượt nghe. `server/operations.ts` quản lý hạn mức và webhook. `app/api/[...path]/route.ts` nối Worker với D1 và R2.
- `lib/music.ts` khai báo bộ mẫu hư cấu. Ảnh, bản thu gốc, cấu hình hosting thật và dữ liệu người dùng không nằm trong Git.

## Chạy trên máy phát triển

Cần Node 24, npm và FFmpeg có libmp3lame, libwebp, libopus. Lệnh tạo mẫu chỉ ghi tệp còn thiếu, sinh âm thanh tổng hợp, ảnh màu và cấu hình local-only. Dùng các lệnh sau trên một D1 local trống. Với D1 đang dùng, chỉ chạy những migration chưa áp dụng, theo thứ tự tên.

```sh
npm ci
node scripts/local-demo.mjs
npm run build
for file in drizzle/*.sql
do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$file" || exit 1
done
npm start
```

## Kiểm thử

Bộ release dùng Miniflare với D1, R2 tạm và đích webhook giả lập. Thông báo webhook lỗi cho báo cáo thử là ca kiểm tra phản hồi 503. Bản dựng kiểm thử độc lập với dữ liệu người dùng. Các lệnh sau chạy từ thư mục gốc sau khi tạo mẫu.

```sh
npx tsc --noEmit
node --test tests/pwa.mjs tests/request-policy.mjs tests/optics.mjs
node --test tests/cache.mjs tests/moderation.mjs tests/listening.mjs tests/routes.mjs
node tests/glass-contrast.mjs
node tests/sound.mjs
npm run build
node --import ./scripts/sites-env.mjs tests/release.mjs --built
```

Workflow `.github/workflows/ci.yml` chạy các lệnh trên và một job so SHA-256 của WASM với bản biên dịch riêng từ `dsp/lib.rs`. Dùng Rust 1.100.1 với đích wasm32-unknown-unknown và `RUSTUP_TOOLCHAIN=1.100.1 bash dsp/check.sh` để kiểm lại. Kiểm tra tín hiệu chạy trên bản đã lưu trong Git.

Trên pull request, CI còn dùng Playwright trong môi trường Python tạm với Chrome của runner để kiểm tra thao tác chạm và phát ngoại tuyến. Khi thử trên máy có Playwright và Chromium, chạy `python3 tests/mobile.py` sau khi build. Biến `CHROME` có thể trỏ tới tệp thực thi Chromium. Máy chủ kiểm thử chỉ lắng nghe loopback, dùng tài khoản và bản thu giả lập, không dùng làm máy chủ phát hành.

Đọc [hướng dẫn vận hành](docs/STORE-READINESS.md) trước khi nâng cấp. Chủ dự án chưa xác nhận giấy phép cho mã ứng dụng. Quyền đối với nhạc, ảnh và giấy phép thành phần bên thứ ba được quản lý riêng.

### AURA Glass và chế độ khách

- Cảm hứng từ [giới thiệu Liquid Glass của Apple](https://www.apple.com/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/) với lớp điều khiển nổi, bắt sáng theo ngữ cảnh, chuyển động bằng thao tác. Ảnh bìa giữ màu gốc. Dải khúc xạ SVG lấy độ sáng từ bìa để tạo viền kính đen trắng. Màu chủ đạo áp dụng cho các nút chính.
- Duyệt, tìm, phát và lưu tối đa 40 bài bằng chế độ khách. Chỉ ID bài yêu thích lưu trong trình duyệt. Danh mục tra lại các ID để chỉ hiển thị bản thu đang công khai. Thư viện đã đăng nhập là riêng, không tự nhập hay ghi đè từ thư viện khách.

### Giao diện Khám phá

- Kính ở Tiêu điểm, chú thích, thanh phát và thanh điều hướng dùng phản xạ đen trắng. Ảnh bìa và nút nhấn chính vẫn có màu. Phối màu sáng và tối nằm trong `app/discover.css`, dựa trên [hướng dẫn về các lớp kính của ColorME](https://colorme.vn/blog/liquid-glass-la-gi-hieu-ung-kinh-kieu-apple-cach-tao-bang-css). Trên trình duyệt thiếu bộ lọc phông nền, bề mặt chuyển sang màu đặc.
- `Spotlight` trong `app/liquid-glass.tsx` nhận thao tác vuốt ngang trên vùng ảnh hoặc chữ. Thay đổi tiêu điểm không đổi hàng chờ và không tự phát nhạc. Phản sáng dùng biến CSS cập nhật theo khung hình và tắt khi người dùng yêu cầu giảm chuyển động.
- Chạy `node tests/glass-contrast.mjs` để kiểm tra phối màu mô phỏng trên nền rất sáng và rất tối. Kiểm tra thêm bằng mắt với ảnh bìa thực tế vì độ chói thay đổi theo vị trí và bộ lọc của trình duyệt.

### Kính và chuyển động

- Theo [Materials](https://developer.apple.com/design/human-interface-guidelines/materials) và [Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars), hiệu ứng nổi tập trung vào điều hướng và điều khiển. Chạm vào tab để thấy biểu tượng và chữ nổi lên, ánh sáng bám điểm chạm. Vuốt dọc sẽ hủy nhấn.
- Trên điện thoại, khi ô tìm kiếm nằm ở hàng riêng (màn hình rộng tối đa 700 px), cuộn xuống qua đầu trang để thu ô tìm kiếm, cuộn lên nhẹ để hiện lại. Hàng AURA, nút đổi nền, tài khoản, ba tab dưới và trình phát vẫn ở nguyên vị trí. Có thể chạm vào nội dung ở chỗ ô tìm kiếm vừa thu lại. Ô tìm kiếm luôn hiện khi đang nhập, khi bật Giảm chuyển động hoặc khi nằm cùng hàng với logo trên màn hình rộng.
- Độ nảy mặc định là 65%. Giảm chuyển động được ưu tiên và tắt thanh chỉnh độ nảy.
- Ánh phản chiếu đi theo con trỏ và gợn nhẹ khi chạm, kể cả trên vùng trống và trong hộp thoại. Lớp này không nhận sự kiện nhấn. Cuộn sẽ ẩn hiệu ứng. Chế độ giảm chuyển động, giảm trong suốt hoặc màu tương phản bắt buộc sẽ tắt lớp phản chiếu.
- Vào **Cá nhân → Kính và chuyển động**. Kéo theo bước 0,1% hoặc chạm **Kính mờ** (0%) và **Siêu kính lỏng** (100%). Mặc định là 82%. Kính mờ vẫn cho ánh sáng xuyên qua. Kéo sang phải để thấy rõ nền dần, viền nổi và bắt sáng hơn. Thanh trên, trình phát, điều hướng, lời nổi, nhãn bìa, khung tuyển tập và hộp thoại cùng thay đổi. Ở 100%, nhãn bìa và thanh trên máy tính hết mờ. Các thanh trên màn hình hẹp giữ độ mờ 0,8 px và hộp thoại giữ 3 px để dễ đọc chữ. Viền phản sáng luôn trung tính. Khi tăng độ trong, màu gốc của bìa phía sau hiện dần. Ở mức mặc định, lớp phủ đen hoặc trắng của thanh chỉ còn khoảng 2%.
- Trong **Khám phá**, chọn **Thể loại** hoặc **Nghệ sĩ**. Một cách nhóm chỉ hiện khi có ít nhất ba bài và hai nhóm trong kết quả đã tải. Vuốt ngang hoặc dùng nút chuyển tuyển tập, mở danh sách, phát cả nhóm hoặc chạm để tiếp tục bài đang nghe. Khi nhóm theo nghệ sĩ, dùng **Trang nghệ sĩ** để mở hồ sơ. Đổi cách nhóm không thay hàng chờ. Hàng gợi ý bỏ qua bài tiêu điểm đầu tiên và sáu bài đang hiển thị ở Góc Lossless.
- Kéo để xem thay đổi trực tiếp trên các thanh và ô mẫu. Trình duyệt cập nhật các lớp kính tối đa một lần mỗi khung hình và lưu khi thả tay. Nhãn trên trình phát ngoại tuyến dùng cùng mức đã lưu. Giá trị cũ được giữ lại cho tới khi bạn thay đổi hoặc khôi phục mặc định. Tùy chọn chỉ lưu trong trình duyệt ở `aura:material`. Thiết lập giảm chuyển động và giảm độ trong của hệ điều hành được ưu tiên nếu trình duyệt hỗ trợ.
- Lấy cảm hứng từ các phần về ánh sáng, phản hồi khi chạm và chuyển động đàn hồi trong [Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) và phần trình phát thu nhỏ trong [Build a UIKit app with the new design](https://developer.apple.com/videos/play/wwdc2025/284/). Phiên bản web dùng lò xo có giảm chấn cho vị trí và lực nhấn của viên kính, Web Animations cho nút và trình phát, cùng lớp ảnh riêng để khúc xạ viền. Khi viên kính chạm mép thanh tab, phần chuyển động vượt đích chuyển thành độ nén.
- Cách dùng trường dịch chuyển theo hai trục tham khảo [Liquid Glass in the Browser](https://kube.io/blog/liquid-glass-css-svg/). AURA tính biên theo kích thước của từng tấm kính rồi lưu đệm bản đồ. Lớp SVG chỉ chứa bản sao của ảnh hiển thị. Khung hình khi kéo tab không cần vẽ lại bản đồ.
- Chạy `node --test tests/optics.mjs` trên Node 24 để kiểm tra chuyển động theo thời gian, đổi hướng và độ cong viền. `node tests/glass-contrast.mjs` kiểm tra mô hình màu tại 1.001 mức cho cả hai giao diện. Cần kiểm tra riêng trên điện thoại để đo tốc độ khung hình thực.

## Bộ nhớ đệm và tìm kiếm

Danh mục công khai cho khách có thời gian lưu 30 giây trên trình duyệt và 60 giây trên CDN. Dữ liệu cá nhân và danh sách lưu riêng dùng private, no-store. Sau khi gỡ, ẩn hay xóa bài, danh mục có thể còn kết quả tối đa 60 giây. Metadata ảnh và bản thu theo UUID có hạn 45 giây mỗi isolate, tối đa 1.024 mục. TTL HTTP chỉ dùng phần thời gian còn lại. Các isolate khác có thể tiếp tục trả nội dung đã ẩn trong tối đa khoảng 45 giây. Dữ liệu đã phát hoặc đã tải về máy cần được xử lý riêng. Không bật quy tắc CDN ghi đè Vary, TTL hay kiểm tra phiên.

Migration 0004 lập chỉ mục FTS5 cho dữ liệu cũ và duy trì bằng trigger. Tìm theo tiền tố của từng từ đã chuẩn hóa không dấu. Dùng after từ phản hồi trước để tải tiếp. Chỉ bật AURA_DEMO=1 khi muốn trộn bản mẫu vào danh mục đã có nhạc.
