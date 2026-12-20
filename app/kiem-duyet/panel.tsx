"use client";
import {useState,useEffect,type FormEvent} from "react";
import {Spectrum} from "./spectrum";
import {call} from "@/lib/client";
type Track = {id:string;title:string;handle:string;format:string;duration:number;rights_basis?:string;license_url?:string;credit?:string};
type Report = {track:string;title:string;handle:string;reason:string;created:number;moderation:string};
type ArtistReport = {handle:string;name:string;reason:string;created:number};
type Audit = {track:string;title:string;action:string;reason:string;created:number};
type Queue = {cases:Array<{id:string;track:string;title:string;kind:string;contact:string;claimant:string;evidence:string;moderation:string}>;pending:Track[];tracks:Report[];artists:ArtistReport[];events:Audit[];suspended:Array<{handle:string;name:string}>;artistEvents:Array<{handle:string;name:string;action:string;reason:string;created:number}>};
export default function Page(){
  const [queue,setQueue]=useState<Queue|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),
    [notice,setNotice]=useState("");
  async function load(){try{setQueue(await call<Queue>("moderation"));}catch(e){setError((e as Error).message);}}
  useEffect(()=>{void load();},[]);
  async function act(e:FormEvent<HTMLFormElement>,path:string){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    const data=new FormData(e.currentTarget,(e.nativeEvent as SubmitEvent).submitter);
    try{
      const file=data.get("opus");
      if(data.get("action")==="approve" && file instanceof File && file.size) await call(path+"/opus","PUT",file);
      await call(path,"POST",{action:data.get("action"),reason:data.get("reason"),lossless_verified:data.get("verified")==="on"});setNotice("Đã xử lý.");await load();}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  const reason=<label>Ghi chú xử lý (nghệ sĩ sẽ thấy lý do ẩn bài)<textarea name="reason" minLength={5} maxLength={300} required rows={2}/></label>;
  const button=(value:string,label:string)=><button className="btn soft compact" name="action" value={value} disabled={busy}>{label}</button>;
  return <main className="aura-policy" lang="vi"><a href="/">← AURA Music</a><h1>Bảng kiểm duyệt</h1>
    {!queue&&!error&&<p role="status">Đang tải…</p>}{error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
    {queue&&<>
      <h2>Nhạc chờ duyệt</h2>{!queue.pending.length&&<p>Không có bài chờ.</p>}
      {queue.pending.map(t=><section key={t.id}><h3>{t.title}</h3><p>@{t.handle} · {t.format} · {t.rights_basis}</p>
        {t.credit&&<p>Ghi công: {t.credit}</p>}{t.license_url&&<p><a href={t.license_url} rel="noopener noreferrer" target="_blank">Xem nguồn giấy phép</a></p>}
        <Spectrum id={t.id} title={t.title}/>
        <form onSubmit={e=>act(e,"moderation/"+t.id)}><a href={"/api/review-audio/"+t.id} download={t.id+"."+t.format.toLowerCase()}>Tải bản gốc</a>
          <label>Bản tiết kiệm Opus 96 kbps (tùy chọn)<input name="opus" type="file" accept=".ogg,.opus,audio/ogg"/></label>
          {["FLAC","WAV"].includes(t.format)&&<label><input type="checkbox" name="verified"/> Đã xác minh nguồn lossless</label>}
          <label>Lý do gửi cho nghệ sĩ nếu từ chối hoặc ẩn<textarea name="reason" minLength={5} maxLength={300} required rows={2}/></label>{button("approve","Duyệt và công khai")}{button("reject","Từ chối")}</form></section>)}
      <h2>Bản quyền và khiếu nại</h2>
      {queue.cases.map(c=><section key={c.id}><h3>{c.kind==="appeal"?"Khiếu nại":"Yêu cầu gỡ"} · {c.title}</h3>
        <p>Mã {c.id} · {c.claimant} · {c.contact}</p><p>{c.evidence}</p>
        <p>Phản hồi người gửi qua email. Giữ kín thông tin liên hệ trong ghi chú gửi nghệ sĩ.</p>
        <form onSubmit={e=>act(e,"moderation/"+c.id+"/copyright")}>{reason}
          {["legacy","approved"].includes(c.moderation)&&button("hide","Ẩn bài")}
          {["hidden","rejected"].includes(c.moderation)&&button("reopen","Chuyển lại hàng chờ")}
          {button("resolve","Đóng yêu cầu")}</form></section>)}
      <h2>Báo cáo bài hát</h2>{!queue.tracks.length&&<p>Không có báo cáo đang mở.</p>}
      {queue.tracks.map((t,i)=><section key={t.track+":"+i}><h3>{t.title}</h3><p>@{t.handle} · {t.reason}</p>
        <form onSubmit={e=>act(e,"moderation/"+t.track)}>{reason}{["legacy","approved"].includes(t.moderation)&&button("hide","Ẩn bài và xử lý báo cáo")}{button("resolve","Đóng báo cáo")}</form></section>)}
      <h2>Báo cáo nghệ sĩ</h2>{!queue.artists.length&&<p>Không có báo cáo đang mở.</p>}
      {queue.artists.map((a,i)=><section key={a.handle+":"+i}><h3>{a.name}</h3><p>@{a.handle} · {a.reason}</p><a href={"/nghe-si/"+encodeURIComponent(a.handle)}>Xem hồ sơ và các bài công khai</a>
        <form onSubmit={e=>act(e,"moderation/"+encodeURIComponent(a.handle)+"/artist")}>{reason}{button("resolve","Đóng báo cáo")}{button("suspend","Ẩn hồ sơ và nhạc")}</form></section>)}
      <h2>Hồ sơ đang ẩn</h2>{queue.suspended.map(a=><section key={a.handle}><h3>{a.name}</h3>
        <form onSubmit={e=>act(e,"moderation/"+encodeURIComponent(a.handle)+"/artist")}>{reason}{button("restore","Hiện lại hồ sơ")}</form></section>)}
      <h2>Nhật ký xử lý bài hát</h2><ul>{queue.events.map((x,i)=><li key={i}>{new Date(x.created).toLocaleString("vi-VN")} · {x.title} · {x.action} · {x.reason}</li>)}</ul>
      <h2>Nhật ký xử lý nghệ sĩ</h2><ul>{queue.artistEvents.map((x,i)=><li key={i}>@{x.handle} · {x.action} · {x.reason}</li>)}</ul>
    </>}
  </main>;
}
