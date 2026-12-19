export const metadata = {description:"Cách AURA xử lý dữ liệu và các lựa chọn của người dùng.",title:"Quyền riêng tư | AURA Music"};
export default function Privacy() {
  return <main className="aura-policy"><a href="/">← AURA Music</a><h1>Quyền riêng tư</h1>
    <p>AURA Music cho phép nghe các bài công khai mà không cần tài khoản AURA. Để tạo hồ sơ, tải nhạc, đồng bộ bài yêu thích, chặn hoặc báo cáo, AURA nhận mã định danh từ dịch vụ đăng nhập ChatGPT. AURA không lưu mật khẩu ChatGPT.</p>
    <h2>Dữ liệu AURA sử dụng</h2>
    <p>Hồ sơ gồm tên người dùng, nghệ danh, tiểu sử và ảnh. AURA lưu bản thu, ảnh bìa, metadata và thời điểm xác nhận quyền khi bạn gửi nhạc; lưu danh sách yêu thích, người bị chặn và nội dung báo cáo để cung cấp các chức năng bạn chọn. Hồ sơ và bài được duyệt có thể được bất kỳ ai có link xem hoặc nghe.</p>
    <p>Dữ liệu ứng dụng được lưu bằng dịch vụ Cloudflare D1 và R2 do nền tảng Sites cung cấp. Trình duyệt có thể lưu lựa chọn nền, EQ và mã bài yêu thích của khách trên thiết bị. Các mục khách không gắn với tài khoản và có thể xóa bằng cách xóa dữ liệu trang trong trình duyệt.</p>
    <p>Để nghe ngoại tuyến, trình duyệt lưu giao diện ngoại tuyến và biểu tượng ứng dụng. Khi bạn nhấn Tải về, 9 bài mẫu AURA và ảnh bìa được lưu trên thiết bị. Bạn có thể gỡ chúng ở Thư viện. Người khác dùng cùng trình duyệt có thể nghe các bản đã tải. Tên bài, nghệ sĩ và bìa đang phát có thể hiện trên màn hình khóa.</p>
    <h2>Quản lý và xóa</h2>
    <p>Bạn sửa hồ sơ hoặc xóa nhạc từ tài khoản. Truy cập <a href="/xoa-tai-khoan">Xóa tài khoản AURA</a> để xóa hồ sơ, bài đã đăng, tệp của bạn, yêu thích, báo cáo và chặn gắn với tài khoản trong AURA. Việc xóa này không xóa tài khoản ChatGPT hay những bản người khác đã lưu về trước đó.</p>
    <p><a href="/dieu-khoan">Điều khoản đăng nhạc</a></p>
  </main>;
}
