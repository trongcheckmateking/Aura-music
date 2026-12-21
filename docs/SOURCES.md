# Nguồn nhạc trên web AURA

## Cách nghe

1. Chọn **AURA Originals**, **YouTube** hoặc **Jamendo** ở đầu trang Khám phá. Trên màn hình nhỏ, mục đầu dùng chữ AURA.
2. Với AURA, gõ tên để tìm trong danh mục có sẵn. Lưu bản gốc trong album theo quyền của bản thu. Quy trình kiểm duyệt và hạn mức tải lên giữ nguyên.
3. Với YouTube và Jamendo, thử tìm không dấu trong tuyển chọn, chẳng hạn “son tung” hoặc “manana”. Các gợi ý là liên kết đến trang của nhà cung cấp. Danh sách được chọn thủ công trong `lib/sources.ts`. Không có tệp nhạc bên ngoài trong mã nguồn.
4. Để mở nội dung khác, dán liên kết video, danh sách YouTube, bài hát hoặc album Jamendo vào ô tìm kiếm. Bấm **Mở trình phát** rồi bấm phát trong khung. AURA chỉ sử dụng mã nội dung và bỏ các tham số theo dõi. Trình phát chính tạm dừng khi khung mở. Đóng khung, chuyển tab hoặc ẩn trang sẽ dừng nội dung ngoài. Nhấn phát để quay lại nhạc AURA.
5. Khi chưa cấu hình API, **Tìm trên YouTube** hoặc **Tìm trên Jamendo** mở trang tìm kiếm gốc. Khi đã cấu hình, **Tìm tại đây** hoặc Enter sẽ gửi từ khóa tới API đã chọn. Thử **Mở trên** nếu nội dung không cho nhúng, cần tài khoản, gặp giới hạn khu vực, lỗi kết nối hoặc trình duyệt chặn khung ngoài.

## Cấu hình độc lập cho từng nguồn

| Biến phía máy chủ | Cách dùng |
| --- | --- |
| `YOUTUBE_API_KEY` | Bật [YouTube Data API v3](https://console.cloud.google.com/apis/library/youtube.googleapis.com) trong đúng dự án rồi tạo khóa, giới hạn cho API này và thiết lập hạn mức dự án. Dùng khóa máy chủ. |
| `JAMENDO_CLIENT_ID` | Đăng ký ứng dụng tại [Jamendo Developers](https://devportal.jamendo.com/) và dùng Client ID của dự án. Kiểm tra điều khoản, mục đích sử dụng và giấy phép. |
| `AURA_YOUTUBE_SEARCHES_DAY` | Số nguyên dương. Mặc định AURA cho phép 40 yêu cầu tìm mỗi ngày UTC trên toàn ứng dụng. |
| `AURA_JAMENDO_SEARCHES_DAY` | Số nguyên dương. Mặc định 200 yêu cầu mỗi ngày UTC trên toàn ứng dụng. |

Trên Sites, lưu hai giá trị xác thực dưới dạng secret trong biến môi trường của đúng dự án và triển khai lại. Trên Cloudflare riêng, dùng Worker Secrets cho thông tin xác thực. Không dùng tiền tố NEXT_PUBLIC hoặc VITE. Giữ các khóa bên ngoài Git, trình duyệt và nội dung trò chuyện. Muốn tắt riêng tìm kiếm API của một nguồn, gỡ biến xác thực tương ứng rồi triển khai lại.

Đọc `GET /api/sources` để kiểm tra hai cờ boolean. Cờ bật chỉ phản ánh biến đã được đặt. Thử một truy vấn thật để kiểm tra hiệu lực, quyền và hạn mức. Kiểm thử tự động dùng phản hồi giả lập và không tiêu hao lượt của dự án.

Máy chủ chỉ nhận `POST /api/sources/youtube` và `POST /api/sources/jamendo` từ ứng dụng với trường `q` dài 2–120 ký tự. Giới hạn 6 lần mỗi phút theo nguồn và định danh băm, sau đó áp dụng trần toàn ứng dụng. Bộ đếm dùng bảng `usage_windows` có từ 0007, không lưu từ khóa. Mỗi yêu cầu đã gửi đến nhà cung cấp đều dùng một lượt kể cả khi lỗi. Ngày UTC của AURA có thể khác kỳ đặt lại của nhà cung cấp. Hạn mức của ứng dụng không bảo đảm chi phí bằng 0.

## Quyền và thiết bị

- [YouTube Search](https://developers.google.com/youtube/v3/docs/search/list) lọc video nhạc được phép nhúng. [Trình phát YouTube](https://developers.google.com/youtube/player_parameters) dùng youtube-nocookie.com, có điều khiển của nhà cung cấp. Không tách âm thanh hoặc phát nền. Xem [chính sách API](https://developers.google.com/youtube/terms/developer-policies).
- [Jamendo Tracks](https://developer.jamendo.com/v3.0/tracks) trả artist, tên, ảnh và đường dẫn phát. AURA chỉ dùng luồng nghe hợp lệ từ máy chủ lưu trữ Jamendo, hiển thị nghệ sĩ và liên kết nguồn. Nếu không có luồng tương thích, dùng widget nhúng của Jamendo. Điều khiển và các liên kết bên trong khung do Jamendo cung cấp. [Điều khoản API](https://devportal.jamendo.com/api_terms_of_use) quy định điều kiện phi thương mại, ghi nguồn và giới hạn lưu ngoại tuyến.
- Trình duyệt kết nối trực tiếp với dịch vụ khi tải ảnh ngoài hoặc mở nội dung. AURA không đưa các bản này vào R2, tải ngoại tuyến, EQ, hàng đợi, bảng lượt nghe hay playlist AURA. Các đường dẫn ngoài không thay đổi quyền phân phối nhạc.
