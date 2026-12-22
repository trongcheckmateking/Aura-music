"use client";
import {useEffect,useState} from "react";
import {ArrowLeft,ArrowUpRight,AudioLines,Cloud,Database,HardDrive,RefreshCw,ShieldCheck} from "lucide-react";
import {call} from "@/lib/client";
import {FREE_BYTES,WARNING_BYTES,STOP_BYTES,prettyBytes,freeLimits,type Dashboard} from "@/lib/capacity";
import {Box} from "@/app/dialogs";
import {ThemeToggle} from "@/app/theme-toggle";

const number=(n:number)=>n.toLocaleString("vi-VN");
const time=(ts:number)=>new Date(ts).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",dateStyle:"short",timeStyle:"short"});
function Gauge({title,value,max}:{title:string;value:number;max:number}){
  const ratio=value/max;
  return <div className="quotaGauge" data-level={ratio>=1?"stop":ratio>=.8?"warn":"ok"}>
    <div><span>{title}</span><b>{number(value)} <small>/ {number(max)}</small></b></div>
    <progress aria-label={title} max={max} value={Math.min(value,max)} />
    {ratio>=.8 && <small>{ratio>=1?"Đã chạm hạn mức tham chiếu":"Sắp chạm hạn mức"} · {number(Math.floor(100*ratio))}%</small>}
  </div>;
}

export default function UsagePanel(){
  const [data,setData]=useState<Dashboard>(),[busy,setBusy]=useState(true);
  const [error,setError]=useState(""),[confirm,setConfirm]=useState(false);
  async function load(action?:"inventory"|"pause"|"resume"){
    setBusy(true);setError("");setConfirm(false);
    try {
      if(action==="inventory")await call("admin/inventory","POST",{});
      if(action==="pause"||action==="resume")await call("admin/intake","PATCH",{paused:action==="pause"});
      setData(await call<Dashboard>("admin/usage"));
    } catch(e){
      const status=(e as {status?:number}).status;
      if(status===404||status===401||status===403){setData(undefined);setError("Chỉ quản trị viên được cấp quyền mới có thể xem số liệu này.")}
      else setError((e as Error).message);
    }finally{setBusy(false)}
  }
  useEffect(()=>{void load()},[]);
  const s=data?.storage, provider=data?.provider;
  const held=s?s.used+s.reserved+s.external:0,full=held>=STOP_BYTES;
  const level=full||s?.paused||!data?.intake?"stop":held>=WARNING_BYTES?"warn":"ok";
  const remaining=Math.max(0,STOP_BYTES-held);
  return <main className="usagePage" lang="vi">
    <div className="usageTop"><a href="/ca-nhan"><ArrowLeft/> Cá nhân</a><ThemeToggle/></div>
    <div className="usageTitle">
      <div><span><AudioLines/> AURA MUSIC</span><h1>Quản trị dung lượng</h1></div>
      <button className="btn soft compact" disabled={busy} onClick={()=>load()}><RefreshCw/> Làm mới</button>
    </div>
    {error&&<p className="usageError" role="alert">{error}</p>}
    <p role="status">{busy?"Đang cập nhật…":data?"Cập nhật lúc "+time(data.at)+" · Giờ Việt Nam":""}</p>
    {data&&s&&<>
      <section className="usageCard storageCard" data-level={level}>
        <div className="usageSplit">
          <h2><HardDrive/> Kho nhạc</h2>
          <strong>{s.paused?"Đã tạm dừng thủ công":!data.intake?"Chưa có người duyệt":full?"Tự động tạm dừng":level==="warn"?"Sắp đầy":"Đang nhận nhạc"}</strong>
        </div>
        <div className="usageAmount">{prettyBytes(held)} <small>/ 10 GB</small></div>
        <div className="capacityRail">
          <progress max={FREE_BYTES} value={Math.min(FREE_BYTES,held)} aria-label="Dung lượng đã dùng và giữ chỗ"/>
          <i style={{left:WARNING_BYTES/FREE_BYTES*100+"%"}}/><i style={{left:STOP_BYTES/FREE_BYTES*100+"%"}}/>
        </div>
        <p>Dung lượng còn lại <b>{prettyBytes(remaining)}</b> trước khi chạm ngưỡng. Cảnh báo từ 8 GB, dừng nhận tệp mới ở 9,5 GB.</p>
        <dl className="usageItems">
          <div><dt>Nhạc gốc · {number(s.tracks)} bài</dt><dd>{prettyBytes(s.originals)}</dd></div>
          <div><dt>Giữ chỗ · {number(s.draftCount)} nháp</dt><dd>{prettyBytes(s.drafts)}</dd></div>
          <div><dt>Phiên bản Opus</dt><dd>{prettyBytes(s.opus)}</dd></div>
          <div><dt>Ảnh bìa và đại diện</dt><dd>{prettyBytes(s.art)}</dd></div>
          <div><dt>Ngoài danh mục</dt><dd>{prettyBytes(s.external+s.unlinked)}</dd></div>
          <div><dt>Dành cho kho khác</dt><dd>{prettyBytes(s.reserved)}</dd></div>
        </dl>
        {s.estimated>0&&<p>{number(s.estimated)} ảnh cũ đang tính theo mức tối đa 1 MiB mỗi ảnh.</p>}
        {!data.intake&&<p role="status">Cần cấu hình người duyệt trước khi AURA nhận bài mới.</p>}
        {(full||s.paused)&&<p role="status">Đã ngưng tạo bản nháp mới. Người nghe vẫn phát nhạc được. {full?"Cần giải phóng dung lượng để tự mở lại nếu không có khóa thủ công.":""}</p>}
        <div className="usageSplit">
          <p>Kho R2 · {s.scanned===null||s.physical===null?"Chưa kiểm kê":prettyBytes(s.physical)+" trong "+number(s.files??0)+" tệp lúc "+time(s.scanned)}</p>
          <button className="btn soft compact" disabled={busy} onClick={()=>load("inventory")}><Database/> Kiểm kê R2</button>
        </div>
        <p>Kiểm kê chỉ đếm tệp hoàn tất trong kho này. Mỗi trang danh sách tốn một yêu cầu loại A. AURA cộng thêm tệp ngoài danh mục vào hạn mức sau khi kiểm kê.</p>
        <button className="btn soft" disabled={busy} onClick={()=>setConfirm(true)}><ShieldCheck/>{s.paused?"Bỏ khóa thủ công":"Tạm ngưng đăng nhạc"}</button>
      </section>
      <section className="usageCard">
        <div className="usageSplit"><h2><Cloud/> Số yêu cầu</h2><a href="https://dash.cloudflare.com/" target="_blank" rel="noopener noreferrer">Cloudflare <ArrowUpRight/></a></div>
        <p>{provider?"Toàn tài khoản Cloudflare, theo Analytics.":data.analytics==="error"?"Cloudflare chưa trả được số liệu. Đang hiển thị ước tính của AURA.":"Chưa kết nối Cloudflare Analytics. Số dưới đây là ước tính riêng của AURA."}</p>
        <h3>Hôm nay · {data.day} UTC</h3>
        <Gauge title={provider?"Workers":"API AURA"} value={provider?.workers??data.today.api} max={freeLimits.workers}/>
        {provider&&<>
          <Gauge title="D1 · Dòng đọc" value={provider.reads} max={freeLimits.reads}/>
          <Gauge title="D1 · Dòng ghi" value={provider.writes} max={freeLimits.writes}/>
        </>}
        <p>AURA ghi nhận {number(data.today.api)} yêu cầu API, gồm {number(data.today.listens)} yêu cầu phát và tua. Một lượt nghe có thể gửi nhiều yêu cầu.</p>
        <h3>R2 · 31 ngày từ {data.since} UTC</h3>
        <Gauge title="Loại A · Ghi và liệt kê" value={provider?.classA??data.month.classA} max={freeLimits.classA}/>
        <Gauge title="Loại B · Đọc" value={provider?.classB??data.month.classB} max={freeLimits.classB}/>
        {!!provider?.unknown&&<p>Còn {number(provider.unknown)} thao tác chưa phân loại. Hãy kiểm tra trên Cloudflare.</p>}
        <p>AURA gộp yêu cầu theo đợt, có thể đếm thiếu khi máy chủ khởi động lại. Hạn mức tham chiếu theo gói miễn phí. Chu kỳ tính phí của tài khoản có thể khác 31 ngày. Đối chiếu hóa đơn trên Cloudflare.</p>
      </section>
      {confirm&&<Box label={s.paused?"Bỏ khóa thủ công?":"Tạm ngưng đăng nhạc?"} close={()=>setConfirm(false)}>
        <p>{s.paused?"AURA sẽ nhận bài mới khi có người duyệt và kho còn đủ chỗ.":"Tạm dừng tạo bản nháp mới. Bản nháp đã giữ chỗ vẫn có thể hoàn tất và mọi người vẫn nghe được nhạc."}</p>
        <button className="btn mint" onClick={()=>load(s.paused?"resume":"pause")}>Xác nhận</button>
        <button className="btn soft" onClick={()=>setConfirm(false)}>Hủy</button>
      </Box>}
    </>}
  </main>;
}
