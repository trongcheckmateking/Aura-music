"use client";
import {useText} from "@/app/preferences";
import {useEffect,useState} from "react";
import {call} from "@/lib/client";
export default function ClaimForm(){
  const t=useText();
  const [track,setTrack]=useState(""),[kind,setKind]=useState("takedown");
  const [reference,setRef]=useState(""),[error,fail]=useState(""),[busy,lock]=useState(false);
  useEffect(()=>{
    const query=new URLSearchParams(location.search);
    setTrack(query.get("track")||"");
    if(query.get("kind")==="appeal")setKind("appeal");
  },[]);
  if(reference)return <p role="status">{t("Đã gửi. Hãy lưu mã yêu cầu")} {reference} {t("để đối chiếu.")}</p>;
  return <form onSubmit={async e=>{
    e.preventDefault();lock(true);fail("");
    const form=new FormData(e.currentTarget);
    try{
      const result=await call("copyright","POST",{...Object.fromEntries(form),kind,confirm:form.get("confirm")==="on",
        track:track.trim().split(/[?#]/)[0].split("/").filter(Boolean).pop()});
      setRef(result.reference);
    }catch(e){fail((e as Error).message)}finally{lock(false)}
  }}>
    <label>{t("Loại yêu cầu")}<select value={kind} onChange={e=>setKind(e.target.value)}>
      <option value="takedown">{t("Yêu cầu gỡ do vi phạm bản quyền")}</option>
      <option value="appeal">{t("Khiếu nại quyết định")}</option>
    </select></label>
    <label>{t("Mã hoặc đường dẫn bài hát")}<input required value={track} maxLength={512} onChange={e=>setTrack(e.target.value)}/></label>
    <label>{t("Họ tên hoặc tổ chức đại diện")}<input required name="claimant" minLength={2} maxLength={120}/></label>
    <label>{t("Email nhận phản hồi")}<input required type="email" name="contact" maxLength={254}/></label>
    <label>{t("Tác phẩm, quyền đại diện, lý do, liên kết chứng minh và mã yêu cầu trước (nếu có)")}
      <textarea required name="evidence" minLength={20} maxLength={2400} rows={6}/></label>
    <label><input type="checkbox" name="confirm" required/> {t("Tôi xác nhận thông tin chính xác theo hiểu biết của mình và có quyền gửi yêu cầu này.")}</label>
    {error&&<p role="alert">{error}</p>}
    <button className="btn mint" disabled={busy}>{busy?t("Đang gửi…"):t("Gửi yêu cầu bản quyền")}</button>
  </form>
}
