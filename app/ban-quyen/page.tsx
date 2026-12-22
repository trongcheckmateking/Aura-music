import ClaimForm from "./form";
export const metadata={title:"Yêu cầu bản quyền · AURA Music",description:"Gửi yêu cầu gỡ bản thu hoặc khiếu nại quyết định kiểm duyệt."};
export default function Page(){
  return <main className="aura-policy"><a href="/">← AURA Music</a><h1>Yêu cầu bản quyền</h1>
    <p>Gửi yêu cầu cho người kiểm duyệt. Xem <a href="/dieu-khoan">quy trình xử lý</a> và <a href="/rieng-tu">quyền riêng tư</a>. Đừng đính kèm thông tin nhạy cảm hoặc mật khẩu.</p>
    <ClaimForm/>
  </main>
}
