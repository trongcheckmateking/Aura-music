# AURA Music · Kiểm tra phát hành và vận hành

Bản độc lập dùng Google OAuth và phiên thiết bị có thể thu hồi. Xem [hướng dẫn máy chủ](INDEPENDENT.md). Việc qua kiểm thử ở Miniflare chưa xác nhận hoạt động của cổng đăng nhập trên production hay việc duyệt ứng dụng tại các cửa hàng.

## Nâng cấp cơ sở dữ liệu

Sao lưu và kiểm tra khả năng khôi phục trước khi chạy trên dữ liệu thật. Không thay 0001 hoặc 0002. Với hệ thống ở 0002, chạy đúng một lần lần lượt các migration sau trên bản sao trước khi nâng cấp. Chạy Worker mới sau khi có đủ bảng và trigger.

| Migration | Mục đích | Đối chiếu sau khi chạy |
| --- | --- | --- |
| 0003_moderation.sql | Cờ xác minh, chỉ mục lý do, audit_log không cascade | Bài cũ mặc định chưa xác minh. Sự kiện bài hát được chép sang nhật ký tối thiểu. |
| 0004_search.sql | FTS5, backfill và trigger đồng bộ | So số hàng với songs và thử tìm không dấu sau khi đổi tên nghệ sĩ. |
| 0005_library.sql | Tâm trạng, kích thước Opus, playlists, playlist_items, follows, upload_parts | Chủ khác không thể xem hoặc sửa playlist. Chọn lại đúng tệp sau mất mạng. |
| 0006_plays.sql | Bộ đếm ngày, phiên chống đếm lặp và muối riêng của D1 | Kiểm tra mốc 30 giây, lượt lặp, ngày UTC+7. Không xuất bảng app_secret. |
| 0007_operations.sql | Hồ sơ bản quyền và hạn mức | Kiểm tra hạn mức và quyền truy cập hàng chờ. |
| 0008_storage.sql | Dung lượng giữ chỗ, khóa nộp bài và thống kê ngày | So sánh `storage_state.used` với `sum(bytes)` từ `storage_objects`. Kiểm kê R2 trước khi mở lại đăng bài. |
| 0009_albums.sql | Tên album tùy chọn và chỉ mục theo nghệ sĩ | Thử trùng tên giữa hai nghệ sĩ, ẩn một bài và kiểm tra đĩa đơn cũ. |

Kiểm tra số bản thu, trạng thái và liên kết R2 trước và sau. Khi lỗi, dừng chuyển lưu lượng và sửa tiến bằng migration mới, hoặc quay về Worker tương thích. Không xóa dữ liệu để chạy lại. Dùng [hướng dẫn kiểm thử](../README.md) cho từng lần phát hành.

| 0010_sync.sql | Phiên web, ghép thiết bị, lịch sử | Thử đồng thời một mã trên hai thiết bị, thu hồi và xóa lịch sử. |
| 0011_device_upload.sql | Quyền gửi bài từ thiết bị | Mặc định tắt, không cấp quyền xóa hay kiểm duyệt. |

### Gói triển khai được quản lý

- D1 tự quản dùng các tệp SQL nguồn theo thứ tự. Trình đóng gói cho Sites giữ nguyên 0001 và 0002, sao chép phần cấu trúc của các migration mới vào `dist/.openai/drizzle`. Không chạy cả hai bộ trên cùng cơ sở dữ liệu.
- Với gói này, API đầu tiên khởi tạo dữ liệu cũ bằng một giao dịch D1 trong `server/initialize.ts`. Dòng duy nhất của `storage_state` đánh dấu hoàn tất. Khi giao dịch lỗi, lượt sau có thể thử lại. Không xóa dòng này để khởi tạo lại. Kiểm thử release dùng đúng bộ SQL đã đóng gói, dữ liệu tạm ở phiên bản 0002 và ba lần tìm kiếm đồng thời.
- Sau khi triển khai, kiểm tra việc mở Khám phá, tìm kiếm và trang cá nhân. Nếu cần đối chiếu tệp, quản trị viên chạy kiểm kê R2. Không sao chép giá trị muối hoặc dữ liệu nhận dạng vào báo cáo.

## Cấu hình máy chủ

| Biến | Công dụng |
| --- | --- |
| `DB`, `BUCKET` | Binding D1 và R2. Không dùng cấu hình local-only cho production. |
| `AURA_ADMIN_IDS` | Danh sách ID đã xác thực, phân tách bằng dấu phẩy. Để trống sẽ khóa API quản trị dung lượng. |
| `AURA_RESERVED_BYTES` | Số byte dành cho kho R2 khác trong cùng tài khoản. Mặc định 0. Giá trị sai định dạng số nguyên không âm khiến hệ thống ngừng nhận tệp. |
| `AURA_CF_ACCOUNT_ID`, `AURA_CF_ANALYTICS_TOKEN` | Tùy chọn. ID tài khoản và secret chỉ đọc Account Analytics, giới hạn vào đúng tài khoản. Xem [hướng dẫn vận hành](DEPLOYMENT.md). |
| `AURA_MODERATOR_IDS`, `AURA_MODERATOR_EMAILS` | Danh sách ID riêng của Site hoặc email được cổng xác thực, phân tách bằng dấu phẩy. Nếu thiếu cả hai, dừng tiếp nhận nhạc. Không đưa danh sách vào Git. |
| `AURA_MODERATION_WEBHOOK` | Bí mật chứa URL HTTPS nhận POST JSON, ví dụ `{"event":"pending","queue":"/kiem-duyet"}`. Các loại khác gồm report, report-artist, copyright. Không gửi tên, email, lý do. Không theo chuyển hướng. Sau 2 giây hoặc khi đích lỗi, kiểm tra cảnh báo và hàng chờ thủ công. Chưa có cơ chế thử lại bền vững. |
| `AURA_ORIGIN` | Nguồn HTTPS cho canonical, Open Graph, robots và sitemap. Mặc định dùng tên miền AURA Music hiện tại. Sitemap giới hạn 50.000 URL, cần chia tệp khi vượt. |
| `AURA_DEMO` | Đặt 1 để hiện nghệ sĩ hư cấu cả khi đã có bản thu thật. Mặc định chỉ thêm mẫu vào danh mục thật rỗng. |
| `AURA_LISTEN_BYTES_HOUR` | Hạn mức byte truyền qua Worker mỗi giờ, mặc định 1 GiB. Đặt số nguyên dương. |

Trên máy chủ riêng, chỉ dùng `AURA_AUTH_MODE=google`. Mã trong `server/auth.ts` xác thực phiên và quyền trên máy chủ. Chế độ `sites` chỉ dành cho cổng Sites xác thực đáng tin cậy và kiểm thử cô lập.

Giới hạn mỗi phút theo thao tác gồm sửa hồ sơ 12, ảnh 12, yêu thích 60, từng loại báo cáo thường 8, bản quyền 4, tạo lượt tải 12, thao tác upload 120, playlist 90, theo dõi và chặn 60 mỗi loại, lượt nghe 60, kiểm duyệt 90 và thao tác ghi của quản trị dung lượng 12. Tài khoản dùng mã băm định danh, khách dùng giá trị băm địa chỉ từ Cloudflare. Hạn mức nghe xét tài khoản hoặc cookie phiên khách, dự phòng bằng băm IP. HTTP 429 có Retry-After. Tính theo byte đã yêu cầu, gồm cả Range. Có thể tính dư do yêu cầu bị hủy, cấp trước tối đa 4 MiB cho khoảng nhỏ và thay isolate. Tệp có sẵn trong cache trình duyệt không đi qua Worker. Giới hạn ứng dụng không thay thế kiểm soát lưu lượng ở biên.

## Quy trình duyệt

- Duyệt bằng `/kiem-duyet`. Xem điều khoản đã chấp nhận, phạm vi quyền đối với tác phẩm, bản ghi, ảnh, sample, chuyển mã và lưu ngoại tuyến. Rà lại quyền cho bài thuộc phiên bản điều khoản cũ trước khi bật bản mới. Kiểm tra phổ nhiều đoạn, đối chiếu nguồn và chỉ chọn xác minh Lossless khi có căn cứ. Tránh đưa dữ liệu của người báo cáo vào lý do công khai cho nghệ sĩ.
- Tải bản gốc qua công cụ riêng cho người duyệt. Khi đủ quyền, trên máy tin cậy có FFmpeg cập nhật, chạy `ffmpeg -n -i "goc.flac" -map 0:a:0 -vn -map_metadata -1 -c:a libopus -b:a 96k -vbr on "tiet-kiem.ogg"`. Nghe đối chiếu toàn bài và đính kèm Ogg Opus tối đa 96 MiB trước khi duyệt. Máy chủ kiểm tra đầu tệp và số byte. Việc đối chiếu nội dung vẫn do người duyệt thực hiện. Không có dịch vụ chuyển mã ngoài. Xem [chi phí và ngoại tuyến](OFFLINE.md).
- Đối chiếu hàng chờ thường với `/ban-quyen`. Liên hệ người yêu cầu qua kênh vận hành đã xác nhận. Đóng, ẩn hoặc chuyển về chờ duyệt lại theo kết quả. Các yêu cầu và ghi chú liên quan bị xóa theo bài. audit_log chỉ giữ mã bài, căn cứ quyền, phiên bản điều khoản, thời điểm xác nhận, hành động và thời điểm xử lý.
- Khi ẩn hoặc xóa, danh mục khách có thể còn tối đa khoảng 60 giây. Ảnh và nhạc có thể còn khoảng 45 giây. Bản tải ngoại tuyến được kiểm tra khi mở lại và khi có mạng, xóa khi nhận 404. Thiết bị mất mạng lâu không bảo đảm thu hồi. Đặt quy tắc dọn multipart bỏ dở ở R2 và theo dõi chênh lệch với D1. Lỗi hủy phiên không cản xóa tài khoản. Khi thao tác xóa tệp thật thất bại, thử lại qua trang xóa.
- Không dùng dữ liệu hoặc tài khoản khách thật để kiểm thử xóa. Kiểm tra điện thoại Android và iPhone, EQ bật/tắt, tai nghe, màn hình khóa, mất mạng, tua và khôi phục. Đối chiếu dung lượng theo thiết bị, hạn mức, khả năng bị trình duyệt dọn cache và chi phí thực.

## TODO của chủ dự án trước khi triển khai

- Xác nhận đơn vị vận hành, liên hệ bảo mật và hỗ trợ, kênh dự phòng bản quyền, độ tuổi, quy trình đồng ý nếu áp dụng.
- Xác nhận thời hạn tiếp nhận, gỡ, thông báo, phản hồi và khiếu nại, chính sách vi phạm lặp lại, khôi phục, căn cứ lưu nhật ký và quyền đối với bản thu cũ.
- Chốt vòng đời hồ sơ, nhạc, thống kê, báo cáo, khiếu nại, nhật ký, bản sao lưu và lịch dọn tự động. Xác nhận analytics và dữ liệu của các nhà cung cấp hạ tầng. Cập nhật `/dieu-khoan` và `/rieng-tu`, tăng phiên bản nếu điều khoản thay đổi.
- Chọn người duyệt, đích webhook, hạn mức và giấy phép mã nguồn. Kiểm tra lại văn bản hiện hành với người có chuyên môn cho thị trường dự định phục vụ.

## Kiểm tra trình phát web

- Thử CSV và TSV từ các ứng dụng khác, tên tiếng Việt có dấu, nhiều bản cùng tên, bài bị gỡ khi đang xem trước và danh sách thứ 31. Kiểm tra bằng tài khoản khách rằng nội dung nhập và lời LRC không được gửi lên mạng.
- Với LRC theo từ, thử tua, ghim, đổi bài và chỉnh độ trễ ở cả hai nền và khi giảm chuyển động. Xóa lời trên máy trước khi bàn giao thiết bị dùng chung.
- Bật EQ, kiểm tra âm lượng khi chồng âm, hủy giữa chừng, tua khi đang trộn và đổi bài từ màn hình khóa. Thử cả khi trình duyệt chặn tự phát bài thứ hai, không hỗ trợ chỉnh âm lượng hoặc chuyển sang tiết kiệm dữ liệu.
- Hẹn dừng khi hết bài và sau 15 phút trên điện thoại thật. Kiểm tra lại khi khóa màn hình và bật tiết kiệm pin. Trang dự phòng khi mở lại ngoại tuyến tiếp tục dùng trình phát đơn giản.
- Đợt nâng cấp trình phát không cần đổi schema. Môi trường đích vẫn cần đầy đủ migration cho bản web.

## Trước khi gửi lên store

| Hạng mục | Trạng thái cần kiểm tra |
| --- | --- |
| Tải / duyệt một bài tự sáng tác | Chạy hai tài khoản thử đã xác thực hợp lệ trên môi trường phù hợp. Thử tải bản nhỏ, thấy chờ duyệt, duyệt, nghe khi đăng xuất rồi gỡ. Không giả danh tài khoản trên production. |
| Công tác vận hành | Xác nhận chủ tài khoản biết duyệt và xử lý báo cáo và công bố kênh hỗ trợ thực có người nhận, quy trình khiếu nại bản quyền, địa chỉ cần thiết và thời hạn lưu/xóa đúng thực tế. |
| Quản lý quyền, thị trường và bản quyền | Xác nhận thỏa thuận của nghệ sĩ và điều kiện theo thị trường phát hành. Không tải catalog thương mại khi chưa có quyền, không bật mua Premium trong đợt này. |
| Android bản store | APK cá nhân không phải bản nộp store. Chuẩn bị AAB ký, target API hiện hành, thử nghiệm nội bộ/kín theo loại tài khoản, hỗ trợ phát nền và kiểm thử thiết bị/mạng yếu, Data safety, content rating, đường dẫn xóa tài khoản, chính sách quyền riêng tư và người duyệt test account. |
| iOS | Chưa có bản iOS. Xây bản native/có tiện ích đủ, không chỉ bọc web và kiểm thử background audio, VoiceOver, gián đoạn cuộc gọi, quản lý phiên, nếu có đăng ký thì cho khởi tạo xóa trong app và đối chiếu SDK/Xcode, yêu cầu đăng nhập, privacy labels, URL hỗ trợ và tài khoản thử. |
| Công bố | Chủ sở hữu xác nhận vị trí phát hành, danh tính/giấy phép, dữ liệu khai báo và bản dựng ký. Việc duyệt do Apple/Google quyết định. |

Đối chiếu thêm với [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Google Play nội dung người dùng](https://support.google.com/googleplay/android-developer/answer/9876937), [Google Play xóa tài khoản](https://support.google.com/googleplay/android-developer/answer/13327111), [Google Play API mục tiêu](https://support.google.com/googleplay/android-developer/answer/11926878), [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [OWASP MASVS](https://mas.owasp.org/MASVS/).

## Nguồn ngoài trên web

- Kiểm tra [cấu hình máy chủ và hạn mức tìm kiếm](SOURCES.md), điều khoản, quyền riêng tư, giới hạn khu vực và quyền phát từng nội dung. Xác nhận điều kiện phi thương mại với Jamendo hoặc có thỏa thuận phù hợp trước khi khai thác thương mại.
- Thử tìm bằng tên, dán URL, tắt mạng và mở trang gốc. Kiểm tra cả tình huống không có khóa, hết lượt tìm và video từ chối nhúng. Kiểm tra trên trình duyệt và PWA thật, đặc biệt khi có trình chặn nội dung.
- Hai nguồn trực tuyến không đi vào bản APK ngoại tuyến. Đánh giá lại chính sách từng nền tảng nếu tích hợp trong ứng dụng di động.
