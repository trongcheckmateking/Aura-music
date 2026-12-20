import UsagePanel from "./panel";
import "./usage.css";

export const metadata={
  title:"Quản trị dung lượng · AURA Music",
  description:"Theo dõi kho nhạc, lưu lượng yêu cầu và hạn mức Cloudflare của AURA.",
  robots:{index:false,follow:false}
};
export default function Page(){return <UsagePanel/>}
