# AURA Music 1.4.1

Trình phát nhạc cá nhân chạy trên Android 8.0 (API 26) trở lên. Mã gói `vn.aura.music.player` cho phép cài song song với AURA Mint 1.2.0 và AURA Offline 1.1.0. Dữ liệu sử dụng được lưu riêng cho từng ứng dụng. Đây là bản APK thử nghiệm ký riêng, dành cho cài trực tiếp.

## Máy chủ và đồng bộ

Xem [cách kết nối AURA](../docs/INDEPENDENT.md). Dùng URL HTTPS nếu chỉ nghe ở chế độ khách hoặc mã ghép do web tạo để đăng nhập. Chọn **Thư viện → Kho nhạc và đồng bộ** để tìm bài do nghệ sĩ đăng, nghe tiếp và quản lý danh sách phát. Nhấn giữ tên bài trong kho để thêm vào danh sách. Tải tệp trong trang Album, xem lại ở Album đã lưu.

APK thử dùng khóa mới trong mỗi lần chạy CI. Bản thử khác chữ ký sẽ không cài đè được. Giữ bản cũ nếu còn dữ liệu cục bộ cần dùng. Gỡ cài đặt xóa dữ liệu riêng của ứng dụng.

## Cài và nghe

1. Mở lần chạy **AURA Android** trong GitHub Actions, đăng nhập GitHub, tải gói AURA-Music-1.4.1 ở phần Artifacts và giải nén. Cũng có thể tải trực tiếp tệp `AURA-Music-1.4.1.apk` về điện thoại Android, mở trong trình quản lý tệp rồi bấm **Cài đặt**. Nếu cần, chỉ cấp quyền cài ứng dụng ngoài cửa hàng cho ứng dụng mở tệp mà bạn tin cậy. Thu hồi quyền này sau khi cài xong. Giữ nguyên Play Protect.
2. Mở **AURA Music** từ biểu tượng trên màn hình ứng dụng. Chạm **Phát ngay** để thử bài có sẵn khi tắt mạng.
3. Trong **Thư viện → Nhạc máy → Thêm nhạc từ máy**, chọn một hoặc nhiều bản nhạc đã tải về máy. Giữ tên bài để bỏ liên kết. AURA không xóa tệp gốc. Khi tệp đã di chuyển, bị xóa hoặc bị thu hồi quyền, hãy gỡ liên kết cũ rồi chọn lại.
4. Tìm theo tên bài hoặc nghệ sĩ, có thể gõ không dấu. Chạm trái tim rồi xem **Thư viện → Yêu thích**. Chạm hoặc kéo qua ba mục ở dưới cùng để chuyển trang.
5. Mở thanh phát thu nhỏ để xem bìa, tua, chuyển bài, lặp, trộn, xem hàng chờ, chọn EQ hoặc hẹn giờ ngủ. Thử tắt màn hình khi nhạc đang phát. Các nút trên màn hình khóa còn tùy giao diện Android, quyền hiển thị nội dung đa phương tiện và chính sách pin của máy.
6. **Cá nhân** có nền đen và nền sáng, thanh điều chỉnh độ trong của kính, hai kiểu chữ, năm màu chủ đạo và hẹn giờ tắt nhạc. Những tùy chọn này chỉ lưu trên điện thoại.

7. Chọn **Nhạc online** trên đầu trang. Chọn YouTube hoặc Jamendo, chạm một gợi ý hoặc dán link HTTPS của video hay bài hát rồi bấm nút tìm. Chạm phát trong trình phát chính thức. Nếu nhà cung cấp chặn phát nhúng, dùng nút mở trên dịch vụ gốc.

## Phạm vi sử dụng

- Android chạy giao diện và phát nhạc trên máy bằng Java. Màn hình chính hoạt động khi tắt mạng. Về Home hoặc tắt màn hình vẫn nghe được nhạc máy và các bản mẫu. Buộc dừng ứng dụng sẽ dừng nhạc. Máy có chính sách tiết kiệm pin mạnh có thể ngắt dịch vụ.
- Khi chưa chọn máy chủ riêng, tìm kiếm bên ngoài dùng máy chủ thử nghiệm cũ. Khi nhập URL hoặc mã kết nối, ứng dụng lưu máy chủ mới và dùng cho cả hai nguồn. Từ khóa chỉ gửi khi người nghe chủ động tìm. Xem [thiết lập nguồn nhạc](../docs/SOURCES.md).
- Khi mở một kết quả, WebView hệ thống chỉ dùng cho trình phát nhúng của YouTube hoặc Jamendo. Dịch vụ có thể nhận IP và dữ liệu trình duyệt, lưu cookie hoặc dữ liệu trang. Liên kết gợi ý và link được dán không cần khóa tìm kiếm. Phát online cần kết nối, phụ thuộc quyền phát và khu vực. Đóng trình phát hoặc rời ứng dụng sẽ kết thúc phiên nhúng. Tìm kiếm không gửi tệp máy. Không gửi tệp máy hay mã đăng nhập cho hai nguồn này.
- Chín đoạn hòa tấu và tranh phong cảnh được tạo bởi demo.mjs khi dựng APK. Các tên nghệ sĩ và tên bài trong bản mẫu đều là hư cấu. Nhạc từ máy sử dụng quyền đọc cho từng tệp bằng trình chọn tài liệu Android. Danh sách đã chọn chỉ lưu thông tin và đường dẫn cấp quyền. Gỡ cài đặt sẽ mất danh sách, lượt yêu thích và tùy chọn.
- Không cần tài khoản Cloudflare. Ngưỡng tải lên 300 MB của AURA trên web không áp dụng cho nhạc nằm trên máy. Định dạng, độ phân giải đầu ra và hiệu ứng âm thanh phụ thuộc bộ giải mã, thiết bị và tai nghe.
- Trình phát dùng MediaPlayer, dịch vụ phát đa phương tiện và MediaSession. EQ mặc định tắt. Khi bật, ứng dụng dùng Equalizer của Android cho đúng phiên âm thanh. Bốn cấu hình được nội suy theo tần số các dải trên máy và chỉ giảm mức dải. Nếu không có hỗ trợ, ứng dụng quay lại chế độ nguyên bản. Bộ EQ Rust/WASM thuộc dự án web.
- Mã nguồn Java trong `app/src/main/java/vn/aura/music/player`. Các biểu tượng đi kèm giấy phép trong `app/src/main/assets/Lucide-license.txt`. Mục Tuyển tập cho phép chọn theo thể loại hoặc nghệ sĩ của nhạc trên máy. Khi chưa chọn nhạc, mục này dùng bản mẫu. Chỉ thanh tìm kiếm thu lại khi cuộn. Kính trên Android sử dụng độ trong, viền phản sáng và bóng trung tính. Khi cuộn qua thanh phát, chữ trong danh sách dịu đi để giữ rõ nút điều khiển, ảnh bìa vẫn nhìn xuyên qua được. Không áp dụng bộ lọc làm mờ nội dung phía sau theo thời gian thực.

## Tự biên dịch

Cần Linux, Bash, zip, Node.js 20 trở lên, FFmpeg, JDK 21, Android SDK Platform 35, Build Tools 35.0.0 và Python 3. Đặt `ANDROID_HOME` tới SDK. Có thể chỉ định `AURA_PLATFORM` tới android.jar và `AURA_BUILD_TOOLS` tới thư mục Build Tools khi cài riêng.

```sh
bash build.sh
```

Lệnh trên chạy thử nghiệm các đường EQ rồi tạo `build/aligned.apk` chưa ký. Để có APK cài được, đặt biến môi trường `AURA_KEYSTORE` tới kho khóa riêng chứa một khóa ký và `AURA_KEYPASS` tới mật khẩu của kho. Giữ bí mật khóa ký và mật khẩu. Chạy lại bản dựng, sau đó kiểm tra đóng gói.

```sh
bash build.sh
python3 tests/verify.py build/AURA-Music-1.4.1.apk
```

Bản dựng đã ký được kiểm tra bằng apksigner và zipalign. Bài kiểm tra Python kiểm tra quyền Android, nội dung DEX, dịch vụ, tập tin nhạc và bìa. Thử nghiệm thủ công trên thiết bị gồm mở ngoại tuyến, khóa máy khi phát nhạc, tạm dừng và chuyển bài, chọn tệp, quyền còn hiệu lực sau khi mở lại app, gỡ liên kết mà vẫn giữ tệp gốc và đổi giao diện.

GitHub Actions tạo một khóa tạm cho mỗi lần chạy và xóa khóa đó sau khi ký. Để phát hành các bản cập nhật tại chỗ, chủ dự án cần tự quản lý một khóa ký ổn định ngay từ bản phát hành đầu tiên. Android yêu cầu cùng chữ ký khi cập nhật tại chỗ. Nếu tự tạo bản khác bằng khóa riêng, nên đổi tên gói phù hợp hoặc lưu lại các lựa chọn trước khi thay bản thử nghiệm.

## Kiểm tra bổ sung

- Có FFmpeg và ffprobe thì dùng `python3 tests/verify.py build/AURA-Music-1.4.1.apk --decode` để giải mã đủ 9 tệp và đối chiếu thời lượng, định dạng với danh mục.
- Quy trình tự động trên GitHub Actions cài APK lên một máy ảo dùng một lần, thử hai giao diện, thanh kính, khung nghệ sĩ và điều khiển khi tắt màn hình.
- Trên máy ảo Android 8 dành cho kiểm thử, đặt `ANDROID_SERIAL` là mã emulator. Mở ứng dụng với dữ liệu mới, chạm phát bài đầu rồi chạy `bash tests/screen-off.sh`. Kịch bản kiểm tra trạng thái phát với màn hình tắt, chuyển bài và tạm dừng bằng phím media, sau đó đánh thức màn hình.
