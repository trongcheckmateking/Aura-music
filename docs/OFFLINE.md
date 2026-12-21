# Nghe ngoại tuyến

Người nghe mở album từ Thư viện, trang bài hát, trình phát hoặc mục Xem dạng album của danh sách phát. Chỉ trong album mới có các nút tải nhạc. Có thể tải từng bài hoặc chọn cả album. AURA bỏ qua bài đã lưu và tải lần lượt các bài còn thiếu. Trong khi tải có thể chọn “Dừng tải nhạc”. Nếu dừng hoặc mất mạng, mở album và chọn tải tiếp. Bản tải hoàn chỉnh vẫn được giữ; lượt đang dở tải lại từ đầu. Lưu bản gốc đã được công khai theo UUID trong Cache API ở máy này. Chỉ nhận HTTP 200 đầy đủ, đúng kiểu và có kích thước. Lưu chỉ mục tối thiểu cạnh bản thu, gồm bài, đường dẫn, bìa và số byte. Không lưu token, danh tính, phản hồi tài khoản hay dữ liệu kiểm duyệt. Dữ liệu dùng chung trên cùng hồ sơ trình duyệt. Cho phép xóa bài và xem dung lượng. Bản mẫu có cache riêng.

Service worker dùng ReadableStream đọc lần lượt từ Cache API, bỏ qua phần trước offset, cắt phần cuối rồi hủy reader. Trả 206 hoặc 416 kể cả yêu cầu vài byte của Safari. Bộ nhớ phụ thuộc kích thước chunk. Đổi lại, tua gần cuối có thể phải đọc qua phần lớn tệp. Khi đang online, lúc mở lại và khi mạng trở lại, kiểm tra HEAD bỏ qua cache. Chỉ xóa khi máy chủ trả 404, giữ khi mất mạng hoặc lỗi tạm. Trong thời gian máy ngoại tuyến không thể thu hồi bản sao. Không cung cấp DRM.

## Bản tiết kiệm

Người duyệt tải bản gốc về máy tin cậy, chạy FFmpeg tại máy với Opus 96 kbps, nghe đối chiếu rồi đính kèm khi duyệt. Khoảng 2,9 MB cho 4 phút, thêm thao tác R2 ghi và đọc. Không thuê dịch vụ xử lý. Phát bản gốc nếu thiếu Opus hoặc trình duyệt không hỗ trợ. Bản tiết kiệm và gốc dùng đường dẫn khác nhau, cùng kiểm soát công khai và được xóa cùng nhau.
