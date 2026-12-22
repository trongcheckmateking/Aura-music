export const metadata = {description:"Cách AURA xử lý dữ liệu và các lựa chọn của người dùng.",title:"Quyền riêng tư | AURA Music"};
export default function Privacy() {
  return <main className="aura-policy" lang="vi"><a href="/">← AURA Music</a><h1>Quyền riêng tư</h1>
    <p>AURA Music cho phép nghe các bài công khai mà không cần tài khoản AURA. Để tạo hồ sơ, tải nhạc, đồng bộ bài yêu thích, chặn hoặc báo cáo, AURA nhận mã định danh từ Google trên máy chủ độc lập hoặc từ cổng xác thực của phiên bản được lưu trữ. AURA không lưu mật khẩu. Khi đăng nhập Google, AURA dùng mã định danh và email đã xác minh để phân quyền. Phiên đăng nhập có hiệu lực tối đa 30 ngày.</p>
    <h2>Dữ liệu AURA sử dụng</h2>
    <p>Hồ sơ gồm tên người dùng, nghệ danh, tiểu sử và ảnh. AURA lưu bản thu, ảnh bìa, metadata và thời điểm xác nhận quyền khi bạn gửi nhạc. Ứng dụng lưu danh sách yêu thích, người bị chặn và nội dung báo cáo để cung cấp các chức năng bạn chọn. Hồ sơ và bài được duyệt có thể được bất kỳ ai có link xem hoặc nghe.</p>
    <p>Dữ liệu ứng dụng được lưu bằng dịch vụ Cloudflare D1 và R2. Trình duyệt có thể lưu lựa chọn nền, màu chủ đạo, ngôn ngữ, phông chữ, chuyển động, EQ và mã bài yêu thích của khách trên thiết bị. Các mục khách không gắn với tài khoản và có thể xóa bằng cách xóa dữ liệu trang trong trình duyệt.</p>
    <p>Trình duyệt lưu độ chồng âm và lời LRC bạn đã chọn cùng độ trễ theo từng bài. Người dùng chung hồ sơ trình duyệt có thể thấy lời này. Hãy dùng nút xóa lời hoặc xóa dữ liệu trang để gỡ. AURA đọc tệp danh sách và đối chiếu trên thiết bị. Khi lưu vào tài khoản, ứng dụng gửi tên danh sách và mã bài đã chọn. Khi phát nhạc, các yêu cầu nghe và thống kê vẫn hoạt động như bình thường.</p>
    <p>Để nghe ngoại tuyến, trình duyệt lưu giao diện ngoại tuyến, phông chữ và biểu tượng ứng dụng. Khi bạn chọn tải một bài hoặc cả album, AURA lưu bản thu, ảnh bìa và thông tin bài hát trên thiết bị. Để gỡ bản tải, mở album trong Thư viện. Người khác dùng cùng trình duyệt có thể nghe các bản đã tải. Tên bài, nghệ sĩ và bìa đang phát có thể hiện trên màn hình khóa.</p>
    <h2>Đồng bộ thiết bị</h2>
    <p>Khi đã có hồ sơ, AURA lưu vị trí nghe của tối đa 30 bài gần nhất. Trong Cá nhân → Nghe tiếp, bạn có thể xóa lịch sử. Tệp riêng trên điện thoại chỉ được tải lên khi bạn cấp quyền đăng nhạc, chọn bản thu và xác nhận gửi duyệt. Mã kết nối Android dùng một lần trong 5 phút. Phiên thiết bị có hiệu lực tối đa 30 ngày, độc lập với đăng xuất trình duyệt. Dùng Cá nhân → Kết nối Android để thu hồi quyền truy cập.</p>
    <h2>YouTube</h2>
    <p>Tuyển chọn lọc ngay trên máy. Với tính năng tìm trực tuyến đã bật, AURA chỉ gửi từ khóa đến dịch vụ được chọn khi bạn bấm tìm hoặc nhấn Enter. Ứng dụng dùng YouTube API Services. AURA không lưu nội dung tìm bên ngoài vào D1, không gửi mã đăng nhập AURA đến YouTube. Bộ đếm lượt tìm theo nguồn dùng mã băm trong cửa sổ một phút và tổng số yêu cầu theo ngày.</p>
    <p>Khi bạn xem kết quả có ảnh, mở trình phát hoặc truy cập trang gốc, dịch vụ có thể nhận địa chỉ IP, thông tin trình duyệt và trang giới thiệu, đồng thời có thể dùng cookie hoặc bộ nhớ trên thiết bị. AURA không sao chép âm thanh này vào kho tải về. Đọc <a href="https://policies.google.com/privacy">Chính sách quyền riêng tư của Google</a>.</p>
    <h2>Phạm vi sử dụng và thời gian lưu</h2>
    <p>AURA lưu danh sách phát, các nghệ sĩ được theo dõi và số lượt nghe theo ngày. Khi nghe từ 30 giây, ứng dụng dùng mã phiên và giá trị băm có muối của địa chỉ mạng để hạn chế đếm lặp. Mã phiên nằm trong bộ nhớ phiên và cookie aura_sid. Mã giới hạn sử dụng trong D1 là giá trị băm. Ứng dụng không ghi IP thô vào các bảng này. Giá trị băm vẫn có thể liên kết các yêu cầu.</p>
    <p>Phần ứng dụng này tự thống kê lượt nghe, không nhúng công cụ analytics bên thứ ba. TODO chủ dự án xác nhận analytics, nhật ký, bên xử lý và thời hạn lưu ở tầng hạ tầng.</p>
    <p>Biểu mẫu bản quyền lưu tên, email, nội dung chứng minh và quyết định để người duyệt đối chiếu, trả lời. Nếu cấu hình webhook, hệ thống chỉ gửi loại sự kiện và đường dẫn hàng chờ. TODO chủ dự án công bố đơn vị nhận nếu bật webhook.</p>
    <p>Bản tải dở được dọn khi tạo lượt tải mới sau 24 giờ. Khóa chống đếm lặp có cửa sổ 30 phút, giới hạn ghi 1 phút, giới hạn nghe 1 giờ. Dữ liệu hết hiệu lực được dọn dần khi có yêu cầu tiếp theo. Phiên tải dở và bản ngoại tuyến có thể còn trên thiết bị đến khi hoàn tất hoặc xóa dữ liệu trang.</p>
    <p>Nhật ký tối thiểu còn sau khi xóa bài hoặc tài khoản gồm mã bài, căn cứ quyền, phiên bản điều khoản, mốc xác nhận và thao tác kiểm duyệt kèm thời điểm. TODO chủ dự án chốt thời gian lưu và lịch xóa cho tài khoản, bản thu, thống kê, hồ sơ khiếu nại, nhật ký, bản sao lưu và dữ liệu hết hạn.</p>
    <h2>Liên hệ và độ tuổi</h2>
    <p>TODO chủ dự án điền tên đơn vị vận hành, kênh liên hệ về dữ liệu, cách thực hiện quyền truy cập, chỉnh sửa và xóa, độ tuổi tối thiểu cùng quy trình đồng ý của người giám hộ khi cần.</p>
    <h2>Quản lý và xóa</h2>
    <p>Bạn sửa hồ sơ hoặc xóa nhạc từ tài khoản. Truy cập <a href="/xoa-tai-khoan">Xóa tài khoản AURA</a> để xóa hồ sơ, bài đã đăng, tệp của bạn, yêu thích, báo cáo và chặn gắn với tài khoản trong AURA. Việc xóa này không xóa tài khoản dùng để đăng nhập hay những bản người khác đã lưu về trước đó.</p>
    <p><a href="/dieu-khoan">Điều khoản đăng nhạc</a></p>
  </main>;
}
