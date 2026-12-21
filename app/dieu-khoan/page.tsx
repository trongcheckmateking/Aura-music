import { UPLOAD_TERMS_VERSION } from "@/lib/policy";
export const metadata = {description:"Điều kiện đăng tải bản thu và xử lý báo cáo trên AURA.",title:"Điều khoản đăng nhạc | AURA Music"};
export default function Terms() {
  return <main className="aura-policy" lang="vi"><a href="/">← AURA Music</a><h1>Điều khoản đăng nhạc</h1>
    <p>Phiên bản {UPLOAD_TERMS_VERSION}</p>
    <h2>Chỉ gửi nội dung mà bạn có quyền sử dụng</h2>
    <p>Bạn cần có quyền đối với tác phẩm, bản ghi, ảnh bìa và mọi đoạn âm thanh của người khác xuất hiện trong bài. Việc có thể tải hoặc nghe một bài ở nơi khác không đồng nghĩa được phép đăng lại. Hãy giữ tài liệu chứng minh quyền và ghi công nếu giấy phép yêu cầu.</p>
    <p>Khi gửi bài, bạn cho phép AURA lưu bản thu và ảnh bìa, xem xét trước khi công khai, tạo bản nén, truyền phát bài đã duyệt và cho người nghe lưu bản ngoại tuyến trên thiết bị. Hãy kiểm tra quyền cho từng hình thức sử dụng trước khi gửi. Việc này không chuyển quyền sở hữu của bạn.</p>
    <h2>Nguồn nhạc trực tuyến</h2>
    <p>Khi dùng các tính năng YouTube trong AURA, bạn đồng ý chịu sự ràng buộc của <a href="https://www.youtube.com/t/terms">Điều khoản dịch vụ YouTube</a>. Với Jamendo, áp dụng <a href="https://www.jamendo.com/legal/terms-of-use">Điều khoản Jamendo</a> và giấy phép của từng bản thu. Các liên kết này chỉ dùng để nghe trực tuyến. Bạn cần có quyền riêng để đăng lại một bản thu.</p>
    <h2>An toàn nội dung</h2>
    <p>Không đăng nội dung xâm phạm bản quyền, mạo danh, quấy rối, đe dọa, công khai dữ liệu riêng tư hoặc nội dung trái pháp luật. Người nghe có thể báo cáo bài hoặc nghệ sĩ và chặn nghệ sĩ. AURA có thể từ chối hoặc ẩn nội dung khi xử lý báo cáo.</p>
    <h2>Khiếu nại và yêu cầu gỡ bản quyền</h2>
    <ol>
      <li>Chủ quyền hoặc người được ủy quyền dùng <a href="/ban-quyen">biểu mẫu bản quyền</a> trên trang bài hát. Gửi mã bài hoặc đường dẫn, tên và email phản hồi, tác phẩm gốc, phạm vi quyền, chi tiết vi phạm, bằng chứng và xác nhận tính chính xác. Với nội dung khác hoặc khi không dùng được biểu mẫu, liên hệ TODO chủ dự án bổ sung kênh dự phòng.</li>
      <li>Lưu mã yêu cầu. Người duyệt kiểm tra hồ sơ, có thể yêu cầu bổ sung bằng chứng, ẩn bài hoặc đóng yêu cầu, rồi phản hồi qua email. Nghệ sĩ xem lý do ẩn ở trang Tài khoản. TODO chủ dự án xác nhận thời hạn tiếp nhận, gỡ, thông báo, xử lý và phản hồi khiếu nại.</li>
      <li>Nếu cho rằng quyết định có sai sót, chọn “Khiếu nại quyết định” ở <a href="/tai-khoan">Tài khoản</a> hoặc tại biểu mẫu, gửi mã bài, căn cứ sử dụng và tài liệu đối chiếu. Người duyệt có thể chuyển bài lại hàng chờ trước khi phục hồi.</li>
    </ol>
    <p>Hành vi vi phạm lặp lại có thể dẫn đến tạm ẩn hồ sơ và dừng nhận bài sau khi người duyệt xem xét. TODO chủ dự án phê duyệt tiêu chí, thời gian áp dụng, cách thông báo và quy trình phục hồi tài khoản.</p>
    <p>Bài bị gỡ có thể còn trong danh mục tối đa khoảng 60 giây. Bản ngoại tuyến chỉ được kiểm tra lại khi thiết bị kết nối mạng.</p>
    <p><a href="/rieng-tu">Chính sách quyền riêng tư</a></p>
  </main>;
}
