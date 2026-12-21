# AURA Mint 1.2.0

Trình phát nhạc cá nhân chạy trên Android 8.0 (API 26) trở lên. Mã gói `vn.aura.offline.mint` cho phép cài song song với AURA Offline 1.1.0. Dữ liệu sử dụng được lưu riêng cho từng ứng dụng. Đây là bản APK thử nghiệm ký riêng, dành cho cài trực tiếp.

## Cài và nghe

1. Tải tệp `AURA-Mint-1.2.0.apk` về điện thoại Android, mở trong trình quản lý tệp rồi bấm **Cài đặt**. Nếu cần, chỉ cấp quyền cài ứng dụng ngoài cửa hàng cho ứng dụng mở tệp mà bạn tin cậy. Thu hồi quyền này sau khi cài xong. Giữ nguyên Play Protect.
2. Mở **AURA Mint** từ biểu tượng trên màn hình ứng dụng. Chạm **Phát ngay** để thử bài có sẵn khi tắt mạng.
3. Trong **Thư viện → Nhạc máy → Thêm nhạc từ máy**, chọn một hoặc nhiều bản nhạc đã tải về máy. Giữ tên bài để bỏ liên kết. AURA không xóa tệp gốc. Khi tệp đã di chuyển, bị xóa hoặc bị thu hồi quyền, hãy gỡ liên kết cũ rồi chọn lại.
4. Tìm theo tên bài hoặc nghệ sĩ, có thể gõ không dấu. Chạm trái tim rồi xem **Thư viện → Yêu thích**. Chạm hoặc kéo qua ba mục ở dưới cùng để chuyển trang.
5. Mở thanh phát thu nhỏ để xem bìa, tua, chuyển bài, lặp, trộn, xem hàng chờ, chọn EQ hoặc hẹn giờ ngủ. Thử tắt màn hình khi nhạc đang phát. Các nút trên màn hình khóa còn tùy giao diện Android, quyền hiển thị nội dung đa phương tiện và chính sách pin của máy.
6. **Cá nhân** có nền đen và nền sáng, thanh điều chỉnh độ trong của kính, hai kiểu chữ, năm màu chủ đạo và hẹn giờ tắt nhạc. Những tùy chọn này chỉ lưu trên điện thoại.

## Phạm vi sử dụng

- Bản này không có WebView, trình duyệt nhúng, quyền Internet, đăng nhập, đăng bài, kiểm duyệt hoặc đồng bộ tài khoản. Chín đoạn hòa tấu và tranh phong cảnh được tạo bởi demo.mjs khi dựng APK. Các tên nghệ sĩ và tên bài trong bản mẫu đều là hư cấu. Nhạc từ máy sử dụng quyền đọc cho từng tệp bằng trình chọn tài liệu Android. Danh sách đã chọn chỉ lưu thông tin và đường dẫn cấp quyền. Gỡ cài đặt sẽ mất danh sách, lượt yêu thích và tùy chọn.
- Không cần tài khoản Cloudflare. Ngưỡng tải lên 300 MB của AURA trên web không áp dụng cho nhạc nằm trên máy. Định dạng, độ phân giải đầu ra và hiệu ứng âm thanh phụ thuộc bộ giải mã, thiết bị và tai nghe.
- Trình phát dùng MediaPlayer, dịch vụ phát đa phương tiện và MediaSession. EQ mặc định tắt. Khi bật, ứng dụng dùng Equalizer của Android cho đúng phiên âm thanh. Bốn cấu hình được nội suy theo tần số các dải trên máy và chỉ giảm mức dải. Nếu không có hỗ trợ, ứng dụng quay lại chế độ nguyên bản. Bộ EQ Rust/WASM thuộc dự án web.
- Mã nguồn Java trong `app/src/main/java/vn/aura/offline/mint`. Các biểu tượng đi kèm giấy phép trong `app/src/main/assets/Lucide-license.txt`. Mục Tuyển tập cho phép chọn theo thể loại hoặc nghệ sĩ của nhạc trên máy. Khi chưa chọn nhạc, mục này dùng bản mẫu. Chỉ thanh tìm kiếm thu lại khi cuộn. Kính trên Android sử dụng độ trong, viền và bóng trung tính. Không áp dụng bộ lọc làm mờ nội dung phía sau theo thời gian thực.

## Tự biên dịch

Cần Linux, Bash, zip, Node.js 20 trở lên, FFmpeg, JDK 21, Android SDK Platform 35, Build Tools 35.0.0 và Python 3. Đặt `ANDROID_HOME` tới SDK. Có thể chỉ định `AURA_PLATFORM` tới android.jar và `AURA_BUILD_TOOLS` tới thư mục Build Tools khi cài riêng.

```sh
bash build.sh
```

Lệnh trên chạy thử nghiệm các đường EQ rồi tạo `build/aligned.apk` chưa ký. Để có APK cài được, đặt biến môi trường `AURA_KEYSTORE` tới kho khóa riêng chứa một khóa ký và `AURA_KEYPASS` tới mật khẩu của kho. Giữ bí mật khóa ký và mật khẩu. Chạy lại bản dựng, sau đó kiểm tra đóng gói.

```sh
bash build.sh
python3 tests/verify.py build/AURA-Mint-1.2.0.apk
```

Bản dựng đã ký được kiểm tra bằng apksigner và zipalign. Bài kiểm tra Python kiểm tra quyền Android, nội dung DEX, dịch vụ, tập tin nhạc và bìa. Thử nghiệm thủ công trên thiết bị gồm mở ngoại tuyến, khóa máy khi phát nhạc, tạm dừng và chuyển bài, chọn tệp, quyền còn hiệu lực sau khi mở lại app, gỡ liên kết mà vẫn giữ tệp gốc và đổi giao diện.

GitHub Actions tạo một khóa tạm cho mỗi lần chạy và xóa khóa đó sau khi ký. Để phát hành các bản cập nhật tại chỗ, chủ dự án cần tự quản lý một khóa ký ổn định ngay từ bản phát hành đầu tiên. Android yêu cầu cùng chữ ký khi cập nhật tại chỗ. Nếu tự tạo bản khác bằng khóa riêng, nên đổi tên gói phù hợp hoặc lưu lại các lựa chọn trước khi thay bản thử nghiệm.

## Kiểm tra bổ sung

- Có FFmpeg và ffprobe thì dùng `python3 tests/verify.py build/AURA-Mint-1.2.0.apk --decode` để giải mã đủ 9 tệp và đối chiếu thời lượng, định dạng với danh mục.
- Quy trình tự động trên GitHub Actions cài APK lên một máy ảo dùng một lần, thử hai giao diện, thanh kính, khung nghệ sĩ và điều khiển khi tắt màn hình.
- Trên máy ảo Android 8 dành cho kiểm thử, đặt `ANDROID_SERIAL` là mã emulator. Mở ứng dụng với dữ liệu mới, chạm phát bài đầu rồi chạy `bash tests/screen-off.sh`. Kịch bản kiểm tra trạng thái phát với màn hình tắt, chuyển bài và tạm dừng bằng phím media, sau đó đánh thức màn hình.
