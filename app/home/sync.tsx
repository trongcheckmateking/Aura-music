"use client";
import {useEffect,useState} from "react";
import {History, Smartphone, Copy, Play, RefreshCw} from "lucide-react";
import {Box} from "@/app/dialogs";
import {call,seconds} from "@/lib/client";
import type {Account,Song} from "@/lib/music";
import type {HomeProps} from "./use-aura";
import type {Player} from "./use-player";

type Recent={song:Song,seconds:number};
export function useProgress(player:Player,handle?:string){
  const {audio,current}=player;
  useEffect(()=>{
    const deck=audio.current;
    if(!handle||!deck)return;
    let last=-1,heard=!deck.paused;
    const start=()=>{heard=true};
    const save=()=>{
      const position=deck.ended?0:Math.floor(deck.currentTime);
      if(!heard || position===last || (!deck.ended && position<1))return;
      last=position;
      void fetch("/api/history/"+current.id,{method:"PUT",keepalive:true,
        headers:{"X-Aura":"1","Content-Type":"application/json"},
        body:JSON.stringify({seconds:position})}).catch(()=>{last=-1});
    };
    const onHide=()=>{if(document.hidden)save()};
    const clock=setInterval(()=>{if(!deck.paused)save()},15000);
    deck.addEventListener("playing",start);
    deck.addEventListener("pause",save);
    deck.addEventListener("ended",save);
    document.addEventListener("visibilitychange",onHide);
    return ()=>{
      clearInterval(clock);
      deck.removeEventListener("playing",start);
      deck.removeEventListener("pause",save);
      deck.removeEventListener("ended",save);
      document.removeEventListener("visibilitychange",onHide);
    };
  },[audio,handle,current.id]);
}

export function SyncTools({view}:HomeProps){
  const [panel,open]=useState<"device"|"recent">();
  const [list,setList]=useState<Recent[]>([]);
  const [upload,setUpload]=useState(false);
  const [code,setCode]=useState("");
  const [notice,say]=useState("");
  const [busy,pending]=useState(false);
  const [confirm,setConfirm]=useState(false);
  const close=()=>{open(undefined);setUpload(false);say("");setCode("");setConfirm(false)};
  useEffect(()=>{
    if(!code)return;
    const timer=setTimeout(()=>{setCode("");say("Mã đã hết hạn. Hãy tạo mã mới.")},300000);
    return ()=>clearTimeout(timer);
  },[code]);
  async function run(action:()=>Promise<void>){
    pending(true);say("");
    try{await action()}catch(e){say((e as Error).message)}finally{pending(false)}
  }
  const recent=()=>run(async()=>{
    const [items,account]=await Promise.all([call<Recent[]>("history"),call<Account>("me")]);
    view.account.setAccount(account);
    setList(items);
    view.navigation.refresh();
    if(!items.length)say("Khi bạn nghe nhạc AURA, các bài gần đây sẽ hiện ở đây.");
  });
  const play=(item:Recent)=>{
    const a=view.player.audio.current;
    view.player.play(item.song,list.map(x=>x.song),true);
    if(a&&item.seconds>0)a.currentTime=item.seconds;
    close();
  };
  return <>
    <button onClick={()=>open("device")}><Smartphone/>Kết nối Android</button>
    <button onClick={()=>{open("recent");void recent()}}><History/>Nghe tiếp</button>
    {panel&&<Box variant="syncPanel" block={busy} close={close} label={panel==="device"?"Kết nối Android":"Nghe tiếp"}>
      {panel==="device"?<>
        <p>Trong AURA trên điện thoại, mở <b>Cá nhân → Kết nối AURA</b>. Dán mã để đồng bộ bài yêu thích, danh sách phát và lịch sử nghe.</p>
        <p>Mã dùng một lần trong 5 phút. Chỉ nhập mã trên điện thoại của bạn.</p>
        {view.account.account.mediaStorage!==false && <label style={{display:"flex",alignItems:"center",gap:10,paddingBlock:10}}>
          <input type="checkbox" checked={upload} onChange={e=>{setUpload(e.target.checked);setCode("");say("")}}/>
          Cho phép điện thoại gửi bản thu để duyệt
        </label>}
        {code&&<><input aria-label="Mã kết nối Android" readOnly value={code} onFocus={e=>e.target.select()}/>
          <button className="btn mint wide" onClick={()=>run(async()=>{
            await navigator.clipboard.writeText(code);say("Đã sao chép mã.")
          })}><Copy/>Sao chép mã</button></>}
        <button className={"btn wide "+(code?"soft":"mint")} disabled={busy} onClick={()=>run(async()=>{
          const data=await call<{code:string}>("auth/pair","POST",{upload:upload && view.account.account.mediaStorage!==false});
          setCode("AURA1|"+location.origin+"|"+data.code);
        })}>{code?"Tạo mã mới":"Tạo mã kết nối"}</button>
      </>:<>
        <button className="btn soft wide" disabled={busy} onClick={recent}><RefreshCw/>Cập nhật từ thiết bị khác</button>
        {list.map(item=><button key={item.song.id} className="resumeRow" onClick={()=>play(item)}>
          <Play/><span><b>{item.song.title}</b><small>{item.song.name}</small></span>{seconds(item.seconds)}
        </button>)}
      </>}
      {busy&&<p role="status">Đang kết nối…</p>}
      {notice&&<p role="status">{notice}</p>}
      {(panel==="device"||list.length>0)&&<button className="btn soft wide" disabled={busy} onClick={()=>{
        if(!confirm){setConfirm(true);return}
        void run(async()=>{
          if(panel==="device"){await call("auth/revoke","POST");setCode("");say("Đã ngắt kết nối tất cả điện thoại.")}
          else{await call("history","DELETE");setList([]);say("Đã xóa lịch sử nghe.")}
          setConfirm(false);
        })
      }}>{confirm?"Nhấn lần nữa để xác nhận":panel==="device"?"Ngắt kết nối mọi điện thoại":"Xóa lịch sử nghe"}</button>}
    </Box>}
  </>;
}
