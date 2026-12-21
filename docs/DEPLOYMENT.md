# Đưa AURA lên web và điện thoại

Ước tính ngày 20/12/2026, bằng USD. Giả định tự xây ứng dụng, dùng nhạc có đủ quyền, đã có thiết bị và chưa mua tên miền. Phí thuế, tỷ giá, thuê người vận hành, bản quyền âm nhạc và dịch vụ ngoài tùy từng trường hợp.

| Cách dùng | Phí dự kiến | Việc cần làm |
| --- | --- | --- |
| Web và PWA | Có thể 0 USD/tháng trong hạn mức | Dùng HTTPS và cài từ trình duyệt. Có thể thử bằng [tên miền workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/) sau khi bảo vệ đường vào. |
| APK thử trên Android | 0 USD phí cửa hàng | Tự ký và cài trực tiếp. Kiểm tra [quy định xác minh Android](https://developer.android.com/developer-verification) của thị trường. Tài khoản phát hành giới hạn hỗ trợ tối đa 50 thiết bị miễn phí. |
| Google Play | [25 USD một lần](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) | Xác minh tài khoản, tạo AAB và kiểm thử theo yêu cầu. |
| App Store | [99 USD/năm](https://developer.apple.com/programs/enroll/) theo giá tham chiếu | Làm bản iOS, ký, thử trên thiết bị và gửi xét duyệt. |

Hai cửa hàng cộng lại là 124 USD năm đầu, 99 USD/năm sau nếu giữ mức phí này. Nếu dùng Workers Paid ở mức tối thiểu 5 USD/tháng suốt năm, cộng 60 USD/năm. APK và ứng dụng cửa hàng vẫn cần máy chủ để nghe nhạc trực tuyến.

## Tìm kiếm trên nguồn nhạc ngoài

Cấu hình riêng từng nguồn theo [hướng dẫn YouTube và Jamendo](SOURCES.md). Luồng phát không đi qua R2. Mỗi truy vấn API dùng tài nguyên Worker và D1 cho giới hạn sử dụng. Kiểm tra hạn mức ở từng nhà cung cấp trước khi bật cho nhiều người.

## Đưa web lên Cloudflare riêng

1. Chuẩn bị môi trường thử tách khỏi dữ liệu thật. Dùng Node 24, FFmpeg và các lệnh ở [README](../README.md). `node scripts/local-demo.mjs` tạo dữ liệu mẫu và cấu hình local. `vite.config.ts` có sẵn tên tài nguyên local và UUID giả. Trong cấu hình dành riêng cho môi trường triển khai, trỏ `DB` đến đúng D1, `BUCKET` đến R2 **Standard** riêng tư và đặt tên Worker. Giữ `nodejs_compat`. Kiểm tra lại cấu hình sau mỗi lần build. Không công khai bucket hoặc dùng trực tiếp cấu hình local để triển khai.
2. **Bảo vệ đăng nhập trước khi mở Internet.** Mã này giữ nguyên cổng xác thực hiện tại. Trên Cloudflare riêng, cần một cổng tin cậy kiểm tra phiên, bỏ mọi header `oai-authenticated-user-id` và `oai-authenticated-user-email` do khách gửi, rồi gắn danh tính đã xác thực. Khách nghe nhạc được chuyển tiếp không có hai header này. Đóng các đường đi thẳng đến Worker phía sau cổng, kể cả URL thử nghiệm. Xác nhận khách không thể tự khai ID quản trị và phiên thật có thể đăng nhập, đăng xuất. Không có cổng tương thích thì chưa mở dịch vụ công khai.
3. Tạm dừng ghi, sao lưu và thử khôi phục. D1 trống cần `0001` đến `0009`. D1 đã ở `0002` chỉ áp dụng lần lượt `0003` đến `0009` đúng một lần. Nếu đang ở `0008`, chỉ thêm `0009_albums.sql` trước khi đổi Worker. Xem [bảng migration và cấu hình](STORE-READINESS.md). Trên bản sao, đối chiếu số bài, trạng thái, tổng byte và tệp trong R2. Giữ nguyên tệp cũ, kể cả tài khoản đã vượt 300 MB.
4. Đặt `AURA_ORIGIN` trùng địa chỉ HTTPS, `AURA_ADMIN_IDS` là ID người quản trị đã xác thực. Quyền duyệt nhạc cần `AURA_MODERATOR_IDS` hoặc `AURA_MODERATOR_EMAILS` riêng. Tất cả danh sách dùng dấu phẩy. Nếu tài khoản Cloudflare còn kho khác, đặt `AURA_RESERVED_BYTES` bằng dung lượng dự phòng cho chúng, ví dụ 2 GB tương ứng `2000000000`. Rà soát các TODO về liên hệ, quyền, xử lý khiếu nại và dữ liệu trước khi mở đăng ký.
5. Chạy đủ kiểm thử, `npm run build` và `npx wrangler deploy --dry-run --config dist/server/wrangler.json` để đọc lại bindings và kích thước gói. Chỉ khi đã xác nhận đích, dùng `npx wrangler deploy --config dist/server/wrangler.json` với cấu hình môi trường thử đã chuẩn bị. Kiểm tra web, cài PWA, phát khi khóa màn hình, quyền quản trị, nhập bài và xóa trên tài khoản thử. Sau đó mới tiến hành với đích thật. Nếu chuyển từ máy chủ khác, cần chuyển và đối chiếu cả D1 lẫn các khóa tệp R2. Đẩy mã lên Git không chuyển dữ liệu.
6. Mở **Cá nhân → Quản trị dung lượng → Kiểm kê R2** trước khi bật nhận nhạc. Đối chiếu kho trên Cloudflare. Thử tạm ngưng, kiểm tra người nghe vẫn phát được, rồi mở lại. Cài trên Android từ Chrome hoặc trên iPhone bằng Safari → Chia sẻ → Thêm vào Màn hình chính.

## Theo dõi chi phí

| Tài nguyên | Hạn mức miễn phí tham chiếu | Theo dõi ở AURA |
| --- | --- | --- |
| [Workers](https://developers.cloudflare.com/workers/platform/pricing/) | 100.000 yêu cầu/ngày, CPU 10 ms mỗi lần gọi | Yêu cầu Workers hôm nay khi có Analytics, còn lại chỉ ước tính yêu cầu API AURA. Đo riêng CPU trên Cloudflare. |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 5 triệu dòng đọc và 100.000 dòng ghi/ngày, tổng lưu trữ 5 GB | Số dòng đọc và ghi hôm nay cần Analytics. |
| [R2 Standard](https://developers.cloudflare.com/r2/pricing/) | 10 GB-tháng, 1 triệu thao tác A và 10 triệu thao tác B/tháng. Không tính tiền lưu lượng ra Internet. | Kho đã dùng và giữ chỗ, kiểm kê tệp, thao tác ghi và liệt kê loại A, thao tác đọc loại B. |

Chi phí R2 dựa trên trung bình đỉnh dung lượng từng ngày trong kỳ. Một lượt nghe có thể phát sinh nhiều yêu cầu đọc do tua hoặc tải từng khoảng. Ví dụ 11 triệu thao tác B tính phí trước khi áp dụng hạn mức, không có chi phí khác, sẽ vượt 1 triệu thao tác, khoảng 0,36 USD. Đối chiếu kỳ thanh toán và cách làm tròn tại Cloudflare. Hạn mức được chia sẻ với các dự án khác trên cùng tài khoản.

- Mỗi tài khoản được **300.000.000 byte nhạc gốc**. Tính cả bài chờ, bài bị ẩn, bị từ chối và bản nháp. Bản nháp giữ chỗ cho cả tệp trước khi tải phần đầu. Hệ thống dọn tối đa bốn nháp quá 24 giờ mỗi lần có yêu cầu tạo nháp mới. Bài đã phát hành được giữ lại nếu chủ bài vượt hạn mức cũ sau nâng cấp.
- Kho chung tính cả bản gốc, bản nháp, ảnh và Opus. Ảnh cũ chưa có kích thước được tính dự phòng 1 MiB mỗi ảnh. Cảnh báo từ 8 GB. Từ chối cấp chỗ mới nếu vượt 9,5 GB, để dư 500 MB. Mở lại khi có đủ chỗ và có người duyệt, trừ khi khóa thủ công. Khóa thủ công chặn tạo nháp mới. Vẫn có thể hoàn tất phần âm thanh đã giữ chỗ. Ảnh mới và Opus cần đủ chỗ riêng.
- **Kiểm kê R2** đếm tệp đã hoàn thành trong bucket đang kết nối, cộng phần ngoài danh mục vào ngưỡng đến lần kiểm kê sau. Chạy lại sau khi thay đổi tệp từ bên ngoài. Mỗi trang tối đa 1.000 tệp tốn một thao tác A. Nếu chưa xong sau 18 trang, AURA báo lỗi và giữ kết quả trước. Đối chiếu các lượt tải dở, các thao tác xóa thất bại và quy tắc dọn multipart trên Cloudflare. Không tự xóa tệp lạ.
- Muốn theo dõi toàn tài khoản, cấu hình `AURA_CF_ACCOUNT_ID` và lưu `AURA_CF_ANALYTICS_TOKEN` làm secret phía Worker, chỉ cấp quyền **Account Analytics Read** cho đúng tài khoản. Không đưa token vào Git hoặc trình duyệt. Khi làm mới, máy chủ truy vấn [Workers](https://developers.cloudflare.com/analytics/graphql-api/tutorials/querying-workers-metrics/), [D1](https://developers.cloudflare.com/d1/observability/metrics-analytics/) và [R2](https://developers.cloudflare.com/r2/platform/metrics-analytics/). Kiểm tra bằng số liệu thật ở staging. Analytics có thể trễ hoặc dùng dữ liệu lấy mẫu.
- Khi thiếu cấu hình hoặc truy vấn lỗi, trang ghi rõ đang dùng ước tính AURA. Bộ đếm chỉ lưu tổng hợp theo ngày UTC. Nó ghi lần đầu, sau đó gộp mỗi 32 yêu cầu, khi có yêu cầu sau 60 giây hoặc khi mở trang quản trị trên cùng tiến trình. Có thể mất phần chưa ghi khi tiến trình kết thúc. Báo cáo R2 nhìn lại 31 ngày UTC kể cả hôm nay. Số liệu này có thể khác kỳ thanh toán.
- Các thanh yêu cầu cảnh báo từ 80%. Chỉ dung lượng có cơ chế tự dừng cấp chỗ. Theo dõi thêm **Billing → Billable Usage**. Nếu tài khoản hỗ trợ, bật [cảnh báo ngân sách qua email](https://developers.cloudflare.com/billing/manage/budget-alerts/). Cảnh báo không chặn phí. Khi gần hạn mức, kiểm tra nguồn lưu lượng và điều chỉnh hạn mức biên, tạm ngưng đăng nhạc hoặc giảm tải trước khi có thêm yêu cầu.

## Từ PWA đến ứng dụng

- **Android cá nhân**. Sau khi có URL ổn định, dùng [Bubblewrap](https://developer.chrome.com/docs/android/trusted-web-activity/quick-start) tạo Trusted Web Activity từ manifest, chọn mã ứng dụng, lưu khóa ký ở nơi an toàn, công bố `/.well-known/assetlinks.json` đúng mã ứng dụng và vân tay SHA-256 chứng thư ký. Build APK đã ký, cài trên máy và kiểm tra liên kết, đăng nhập, tải nhạc, phát nền và điều khiển khi khóa màn hình.
- **Google Play**. Tạo [Android App Bundle](https://developer.android.com/guide/app-bundle), đặt chứng thư Play App Signing vào Digital Asset Links cho bản phân phối. Hoàn thiện Data safety, phân loại nội dung, liên kết xóa tài khoản và thông tin cho bên duyệt. Tài khoản cá nhân tạo sau ngày 13/11/2023 cần [ít nhất 12 người tham gia thử kín liên tục 14 ngày](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) trước khi xin quyền phát hành công khai.
- **iOS**. Có thể thử PWA trước. Khi làm bản App Store, cần chuẩn bị trải nghiệm iOS có giá trị riêng như quản lý tải ngoại tuyến và phát nền tích hợp hệ thống. Kiểm thử qua TestFlight, hoàn thiện hồ sơ quyền riêng tư và kiểm duyệt nội dung. Apple có thể từ chối ứng dụng chỉ bọc web theo [mục 4.2](https://developer.apple.com/app-store/review/guidelines/).
