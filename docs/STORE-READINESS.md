# AURA Music — phát hành và vận hành

Mục tiêu: web hiện tại và Android/iOS sau đó. Không coi mã phía web là bằng chứng ứng dụng di động đã đạt hay được duyệt. Cập nhật tài liệu store ngay trước ngày nộp.

## Mã web và thiết lập

- Giữ Sites authentication; kiểm tra danh tính và phần việc được phép trên máy chủ. Không xuất Worker này ra ngoài Sites mà chưa thay mô hình xác thực (header do Sites cấp, không phải tiêu đề được tự tin cậy trên Internet).
- Duyệt có đăng nhập và danh sách cho phép phía máy chủ. `AURA_MODERATOR_EMAILS` là email do nhà cung cấp danh tính Sites xác thực; `AURA_MODERATOR_IDS` là danh sách ID riêng theo Site, không phải ID tài khoản ChatGPT chung. Cả hai là tùy chọn, phân cách dấu phẩy, không đưa giá trị vào Git. Nếu không có người duyệt được cấu hình, API từ chối nhận tệp mới. Nên dùng tài khoản quản trị có xác thực hai lớp và kiểm tra rằng đúng tài khoản mở được `/kiem-duyet`.
- Người gửi xác nhận căn cứ quyền phát, chấp nhận phiên bản điều khoản hiện hành và ghi công/đưa link nếu dùng giấy phép mở. Tệp hoàn chỉnh chờ duyệt, chưa có stream công khai. Khi duyệt phải kiểm tra cả bản ghi, tác phẩm, sample và ảnh. Link giấy phép không tự xác minh quyền. Nhạc có sẵn trước migration không được tự động xem như đã xác minh: rà lại từng bài trước khi đưa danh mục ra store.
- Báo cáo bài hoặc nghệ sĩ cần tài khoản AURA. Máy chủ lọc nghệ sĩ đã chặn khỏi danh mục và luồng phát cho người chặn. Người duyệt có thể ẩn bài hoặc hồ sơ, giải quyết báo cáo và xem nhật ký xử lý.
- `/rieng-tu`, `/dieu-khoan` và `/xoa-tai-khoan` có đường dẫn trực tiếp. Khi người dùng xác nhận xóa, hồ sơ và bài biến khỏi danh mục trước rồi dọn D1/R2; nếu trả lỗi, người dùng có thể mở lại trang để thử tiếp. Xóa AURA không xóa ChatGPT. Không hứa xóa bản mà người khác đã tải; phải xác minh thời hạn lưu của bản sao lưu trước khi điền tờ khai phát hành.
- Kiểm tra schema `0002_safety.sql` trên dữ liệu giả lập trước khi triển khai. Không sửa `0001_music.sql` đã áp dụng. Đối chiếu version cũ, sao lưu do nền tảng hỗ trợ, kiểm tra mẫu tồn tại sau deploy. Nếu live có lỗi migration, xử lý forward-fix hoặc quay về bản trước tương thích schema; không xóa cơ sở dữ liệu hay tệp hiện dùng.
- Kiểm thử: `node_modules/.bin/tsc --noEmit`, `node --test tests/request-policy.mjs`, `node tests/sound.mjs`, `node --import ./scripts/sites-env.mjs tests/release.mjs`, và bản có `--built` sau build. D1/R2 dùng dữ liệu mẫu tạm; không tìm cách kiểm thử xóa bằng tài khoản khách thật.

## Trước khi gửi lên store

| Hạng mục | Trạng thái cần kiểm tra |
| --- | --- |
| Tải / duyệt một bài tự sáng tác | Chạy hai tài khoản thử đã xác thực hợp lệ trên môi trường phù hợp: tải bản nhỏ, thấy chờ duyệt, duyệt, nghe khi đăng xuất rồi gỡ. Không giả danh tài khoản trên production. |
| Công tác vận hành | Xác nhận chủ tài khoản biết duyệt và xử lý báo cáo; công bố kênh hỗ trợ thực có người nhận, quy trình khiếu nại bản quyền, địa chỉ cần thiết và thời hạn lưu/xóa đúng thực tế. |
| Quản lý quyền, thị trường và bản quyền | Xác nhận thỏa thuận của nghệ sĩ và điều kiện theo thị trường phát hành. Không tải catalog thương mại khi chưa có quyền, không bật mua Premium trong đợt này. |
| Android bản store | APK cá nhân không phải bản nộp store. Chuẩn bị AAB ký, target API hiện hành, thử nghiệm nội bộ/kín theo loại tài khoản, hỗ trợ phát nền và kiểm thử thiết bị/mạng yếu, Data safety, content rating, đường dẫn xóa tài khoản, chính sách quyền riêng tư và người duyệt test account. |
| iOS | Chưa có bản iOS. Xây bản native/có tiện ích đủ, không chỉ bọc web; kiểm thử background audio, VoiceOver, gián đoạn cuộc gọi, quản lý phiên, nếu có đăng ký thì cho khởi tạo xóa trong app; đối chiếu SDK/Xcode, yêu cầu đăng nhập, privacy labels, URL hỗ trợ và tài khoản thử. |
| Công bố | Chủ sở hữu xác nhận vị trí phát hành, danh tính/giấy phép, dữ liệu khai báo và bản dựng ký. Việc duyệt do Apple/Google quyết định. |

Nguồn chính thức: [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/), [Google Play nội dung người dùng](https://support.google.com/googleplay/android-developer/answer/9876937), [Google Play xóa tài khoản](https://support.google.com/googleplay/android-developer/answer/13327111), [Google Play API mục tiêu](https://support.google.com/googleplay/android-developer/answer/11926878), [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/), [OWASP MASVS](https://mas.owasp.org/MASVS/).
