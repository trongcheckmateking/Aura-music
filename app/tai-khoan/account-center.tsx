"use client";
import { useEffect, useState } from "react";
import type { Account } from "@/lib/music";
import { call } from "@/lib/client";
type Submission = {id: string; title:string; reason?:string; moderation:string};
const labels: Record<string,string> = {pending:"Chờ duyệt",approved:"Đã duyệt",legacy:"Đang công khai",hidden:"Đã ẩn",rejected:"Đã từ chối"};
export function AccountCenter({deletion = false}: {deletion?:boolean}) {
  const [me, setMe] = useState<Account|null>(null);
  const [songs, setSongs] = useState<Submission[]>([]);
  const [error,setError] = useState("");
  const [done,setDone] = useState(false);
  const [saving,setSaving] = useState(false);
  const [removing,setRemoving] = useState<Submission|null>(null);
  const [confirmation,setConfirmation] = useState("");
  async function refresh() {
    try {
      const account = await call<Account>("me");
      setMe(account);
      if (!deletion && account.profile) setSongs(await call<Submission[]>("submissions"));
    } catch(e) {setError((e as Error).message);}
  }
  useEffect(() => { void refresh(); }, []);
  const back = deletion ? "/xoa-tai-khoan" : "/tai-khoan";
  return <main className="aura-policy"><a href="/">← AURA Music</a><h1>{deletion ? "Xóa tài khoản AURA" : "Tài khoản AURA"}</h1>
    {removing && <dialog ref={el=>{if(el && !el.open) el.showModal()}} aria-label="Xóa bản bị từ chối" onCancel={()=>setRemoving(null)}>
      <p>Xóa vĩnh viễn “{removing.title}”?</p>
      <button disabled={saving} className="btn soft" onClick={()=>setRemoving(null)}>Hủy</button>
      <button disabled={saving} className="btn red" onClick={async()=>{
        setSaving(true);setError("");
        try{await call("upload/"+removing.id,"DELETE");await refresh()}
        catch(e){setError((e as Error).message)}finally{setSaving(false);setRemoving(null)}
      }}>Xóa bản thu</button></dialog>}
    {error && <p role="alert">{error}</p>}
    {!me && !error && <p role="status">Đang kiểm tra phiên đăng nhập…</p>}
    {me && !me.authenticated && <a className="btn mint" href={"/signin-with-chatgpt?return_to="+encodeURIComponent(back)}>Đăng nhập để tiếp tục</a>}
    {done ? <p role="status">Đã xóa tài khoản AURA. Tài khoản ChatGPT vẫn giữ nguyên.</p> : me?.authenticated && !me.profile && !me.deleting ? <p>Tài khoản đăng nhập này chưa có hồ sơ AURA.</p> : null}
    {deletion && !done && (me?.profile || me?.deleting) && <section>
      <p>Thao tác này xóa hồ sơ AURA và dữ liệu liên quan. Không thể hoàn tác. Bạn vẫn giữ tài khoản ChatGPT. Nhật ký quyền tối thiểu và bản ngoại tuyến trên thiết bị được mô tả trong <a href="/rieng-tu">Quyền riêng tư</a>.</p>
      <form onSubmit={async e => {e.preventDefault();setError("");setSaving(true);try {
        await call("account","DELETE",{confirm:confirmation});setDone(true);
      } catch(e) {setError((e as Error).message);await refresh();} finally {setSaving(false);}}}>
        <label>Nhập “XÓA AURA” để xác nhận<input value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="off" required /></label>
        <button className="btn red" disabled={saving || confirmation !== "XÓA AURA"}>{saving ? "Đang xóa…" : "Xóa vĩnh viễn tài khoản AURA"}</button>
      </form></section>}
    {!deletion && me?.profile && <>
      <section><h2>Nhạc đã gửi</h2>{me.suspended&&<p role="status">Hồ sơ và nhạc công khai đang được ẩn theo kiểm duyệt.</p>}{songs.length ? <ul>{songs.map(s=><li key={s.id}>{s.title} · {labels[s.moderation] || s.moderation}
        {["hidden","rejected"].includes(s.moderation)&&<a href={"/ban-quyen?kind=appeal&track="+s.id}> · Khiếu nại quyết định</a>}
        {s.reason && <p>Lý do xử lý · {s.reason}</p>}
        {s.moderation==="rejected" && !me.suspended && <div>
          <button className="btn soft compact" onClick={()=>setRemoving(s)}>Xóa bản bị từ chối</button>{" "}
          <a href="/ca-nhan?resubmit=1">Gửi lại bản đã sửa</a>
        </div>}</li>)}</ul> : <p>Chưa có bài đã gửi.</p>}</section>
      <section><h2>Nghệ sĩ đã chặn</h2>{me.blocked?.length ? <ul>{me.blocked.map(a=><li key={a.handle}>{a.name} <button className="btn soft compact" disabled={saving} onClick={async()=>{setError("");setSaving(true);try{await call("block/"+a.handle,"DELETE");await refresh();}catch(e){setError((e as Error).message);}finally{setSaving(false);}}}>Bỏ chặn</button></li>)}</ul>:<p>Chưa chặn nghệ sĩ nào.</p>}</section>
      <p><a href="/xoa-tai-khoan">Xóa tài khoản AURA</a> · <a href="/rieng-tu">Quyền riêng tư</a></p>
    </>}
    {!deletion && me?.deleting && <p><a href="/xoa-tai-khoan">Tiếp tục yêu cầu xóa tài khoản đang chờ</a></p>}
  </main>;
}
