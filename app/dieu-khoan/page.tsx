import { UPLOAD_TERMS_VERSION } from "@/lib/policy";
export const metadata = {description:"Điều kiện đăng tải bản thu và xử lý báo cáo trên AURA.",title:"Điều khoản đăng nhạc | AURA Music"};
export default function Terms() {
  return <main className="aura-policy"><a href="/">← AURA Music</a><h1>Điều khoản đăng nhạc</h1>
    <p>Phiên bản {UPLOAD_TERMS_VERSION}</p>
    <h2>Chỉ gửi nội dung mà bạn có quyền sử dụng</h2>
    <p>Bạn cần có quyền đối với tác phẩm, bản ghi, ảnh bìa và mọi đoạn âm thanh của người khác xuất hiện trong bài. Việc có thể tải hoặc nghe một bài ở nơi khác không đồng nghĩa được phép đăng lại. Hãy giữ tài liệu chứng minh quyền và ghi công nếu giấy phép yêu cầu.</p>
    <p>Khi gửi bài, bạn cho phép AURA lưu bản thu và ảnh bìa, xem xét trước khi công khai, rồi truyền phát bài đã duyệt cho người nghe. Việc này không chuyển quyền sở hữu của bạn.</p>
    <h2>An toàn nội dung</h2>
    <p>Không đăng nội dung xâm phạm bản quyền, mạo danh, quấy rối, đe dọa, công khai dữ liệu riêng tư hoặc nội dung trái pháp luật. Người nghe có thể báo cáo bài hoặc nghệ sĩ và chặn nghệ sĩ. AURA có thể từ chối hoặc ẩn nội dung khi xử lý báo cáo.</p>
    <p><a href="/rieng-tu">Chính sách quyền riêng tư</a></p>
  </main>;
}
