"use client";
import {useText,useLook} from "@/app/preferences";

import {useEffect, useRef, useState} from "react";
import {Download, Headphones, Smartphone, WifiOff, Share, EllipsisVertical} from "lucide-react";
import {downloaded as localSongs,removeTrack,storeTrack,savedSamples,storeSample,eraseSample} from "../public/pwa/collection.js";
import {sampleFor,remaining} from "@/lib/albums";
import {originals,type Song} from "@/lib/music";

interface InstallEvent extends Event {
  prompt:()=>Promise<void>;
  userChoice:Promise<{outcome:"accepted"|"dismissed"}>;
}
declare global {
  interface Window {
    auraPrompt?: InstallEvent;
    auraInstalled?: boolean;
  }
}
const display = "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)";

export function usePwa() {
  const t=useText();
  const [tracks,setTracks]=useState<Array<Song & {coverBytes?:number}>>([]);
  const [operation,setOperation]=useState<"idle"|"downloading"|"stopping"|"erasing">("idle");
  const saving=operation!=="idle";
  const [app,setApp]=useState(false);
  const [canPrompt,setPrompt]=useState(false);
  const [worker,setWorker]=useState<"preparing"|"ready"|"unavailable">("preparing");
  const [working,setWorking]=useState("");
  const revision=useRef(0);
  const [message,report]=useState("");
  const task=useRef<AbortController|null>(null);
  const [online,setOnline]=useState(true);
  useEffect(()=>{
    if(!message||saving)return;
    const timer=setTimeout(()=>report(""),6000);
    return ()=>clearTimeout(timer);
  },[message,saving]);

  useEffect(()=>{
    let active=true;
    const standalone=matchMedia(display);
    const sync=()=>{
      setOnline(navigator.onLine);
      setApp(!!window.auraInstalled || standalone.matches ||
        !!(navigator as Navigator & {standalone?:boolean}).standalone);
      setPrompt(!!window.auraPrompt);
    };
    const controller=new AbortController();
    const options={signal:controller.signal};
    sync();
    standalone.addEventListener("change",sync,options);
    for (const name of ["aura-install","appinstalled","pageshow","offline","online"])
      window.addEventListener(name,sync,options);
    let timer=0;
    async function check() {
      if(!active || task.current)return;
      const stamp=++revision.current;
      try{
        const [audio,samples]=await Promise.all([localSongs(navigator.onLine),savedSamples(originals)]);
        if(active && stamp===revision.current)setTracks([...audio,...samples]);
      } catch {if(active && stamp===revision.current)setWorker("unavailable")}
    }
    async function init() {
      try {
        if (!window.isSecureContext || !("serviceWorker" in navigator) || !("caches" in window)) throw Error();
        const sw=navigator.serviceWorker;
        const ready=()=>{
          if (!active || !sw.controller || new URL(sw.controller.scriptURL).pathname!=="/sw.js") return;
          clearTimeout(timer);
          setWorker("ready");
          void check();
        };
        sw.addEventListener("controllerchange",ready,options);
        window.addEventListener("focus",check,options);
        window.addEventListener("online",check,options);
        timer=window.setTimeout(()=>{ if(active) setWorker("unavailable"); },18000);
        await sw.register("/sw.js",{scope:"/",updateViaCache:"none"});
        await sw.ready;
        ready();
      } catch {
        if(active) setWorker("unavailable");
      }
    }
    void init();
    return ()=>{active=false;clearTimeout(timer);controller.abort();task.current?.abort();};
  },[]);

  async function save(songs:Song[]){
    if(task.current || !online)return;
    if(worker!=="ready"){report(t("Hãy đợi bộ nhớ sẵn sàng rồi tải lại."));return}
    const pending=remaining(songs,tracks);
    if(!pending.length)return;
    const ctl=new AbortController();
    task.current=ctl;
    revision.current++;
    setOperation("downloading");
    try{
      for(const [i,s] of pending.entries()){
        ctl.signal.throwIfAborted();
        setWorking(s.id);
        report(t("Đang tải")+" "+(i+1)+"/"+pending.length+" · "+s.title);
        const sample=sampleFor(s);
        const saved=sample ? await storeSample(sample,ctl.signal) : await storeTrack(s,ctl.signal);
        setTracks(prior=>[...prior.filter(x=>x.id!==s.id),saved]);
      }
      report(t("Đã lưu trên thiết bị này."));
    }catch(e){
      report(ctl.signal.aborted ? t("Đã dừng tải. Các bài đã lưu vẫn còn trên máy.") : e instanceof DOMException && e.name==="QuotaExceededError"
        ? t("Thiết bị thiếu dung lượng. Hãy giải phóng bộ nhớ rồi tải tiếp.")
        : t("Tải chưa xong. Kiểm tra mạng, dung lượng và thử lại."));
    }finally{task.current=null;setOperation("idle");setWorking("")}
  }
  function cancelDownload(){
    if(operation!=="downloading" || !task.current)return;
    setOperation("stopping");
    task.current.abort();
  }
  async function erase(songs:Song[]){
    if(task.current)return;
    task.current=new AbortController();
    revision.current++;
    setOperation("erasing");
    try{
      for(const song of songs){
        const sample=sampleFor(song);
        if(sample)await eraseSample(sample);
        else await removeTrack(song);
        setTracks(prior=>prior.filter(s=>s.id!==song.id));
      }
      report(t("Đã gỡ bản tải về."));
    }catch{report(t("Không thể gỡ bản tải về."))}
    finally{task.current=null;setOperation("idle")}
  }
  return {tracks,save,erase,saving,operation,cancelDownload,working,app,canPrompt,worker,message,online,clear:()=>{if(!task.current)report("")}};
}
type Pwa=ReturnType<typeof usePwa>;

export function InstallGuide({pwa}:{pwa:Pwa}) {
  const {t,look}=useLook();
  const [platform,setPlatform]=useState(()=>{
    const ua=navigator.userAgent;
    if(/iPhone|iPad|iPod/.test(ua) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1)) return "iPhone";
    return /Android/i.test(ua)?"Android":"Máy tính";
  });
  const [status,setStatus]=useState("");
  const [prompting,setPrompting]=useState(false);
  async function install(){
    const prompt=window.auraPrompt;
    if(!prompt || prompting) return;
    delete window.auraPrompt;
    window.dispatchEvent(new Event("aura-install"));
    setPrompting(true);
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      setStatus(choice.outcome==="accepted" ? t("Đã gửi yêu cầu cài đặt. Hãy tìm AURA trên màn hình chính.") : t("Bạn có thể cài sau từ menu trình duyệt."));
    } catch {setStatus(t("Hãy cài từ menu trình duyệt theo hướng dẫn bên dưới."));}
    finally {setPrompting(false);}
  }
  return <>
    <div className="appIdentity">
      <img src="/pwa/aura-192.png" width="68" height="68" alt=""/>
      <div><strong>AURA Music</strong><p>{pwa.app?t("Đã cài trên thiết bị"):t("Nghe nhạc từ màn hình chính")}</p></div>
    </div>
    {!pwa.app && <>
      {pwa.canPrompt && <button className="btn mint installConfirm" onClick={install} disabled={prompting}>
        <Download/>{t("Cài AURA Music")}
      </button>}
      {status && <p role="status">{status}</p>}
      <div className="platforms" role="group" aria-label={t("Thiết bị")}>
        {["Android","iPhone","Máy tính"].map(item=>
          <button key={item} onClick={()=>setPlatform(item)} aria-pressed={item===platform}>{t(item)}</button>)}
      </div>
      {look.language!=="vi" ? <ol>{(platform==="iPhone" ? [
        "Mở AURA trong Safari rồi chạm Chia sẻ.",
        "Chọn Thêm vào Màn hình chính.",
        "Bật Mở dưới dạng ứng dụng web nếu có, rồi chạm Thêm."
      ]:platform==="Android"?[
        "Mở trang này trong Chrome.",
        "Chạm menu và chọn Thêm vào màn hình chính hoặc Cài đặt và tạo lối tắt.",
        "Chọn Cài đặt và mở AURA từ biểu tượng mới."
      ]:[
        "Mở trang trong Chrome hoặc Edge.",
        "Chọn biểu tượng cài đặt trên thanh địa chỉ hoặc mục cài ứng dụng trong menu trình duyệt."
      ]).map(line=><li key={line}>{t(line)}</li>)}</ol>:platform==="iPhone" ? <ol>
        <li>Mở AURA trong <b>Safari</b> và chạm <Share/> <b>Chia sẻ</b>.</li>
        <li>Chọn <b>Thêm vào Màn hình chính</b>.</li>
        <li>Bật <b>Mở dưới dạng ứng dụng web</b> nếu có, rồi chạm <b>Thêm</b>.</li>
      </ol>:platform==="Android"?<ol>
        <li>Mở trang này trong <b>Chrome</b>.</li>
        <li>Chạm <EllipsisVertical/> và chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt và tạo lối tắt</b>.</li>
        <li>Chọn <b>Cài đặt</b> và mở AURA từ biểu tượng mới.</li>
      </ol>:<ol>
        <li>Mở trang trong <b>Chrome</b> hoặc <b>Edge</b>.</li>
        <li>Chọn biểu tượng cài đặt trên thanh địa chỉ hoặc mục cài ứng dụng trong menu trình duyệt.</li>
      </ol>}
    </>}
    <div className="pwaHint">
      <Headphones aria-hidden="true"/><div><b>{t("Nghe khi khóa màn hình")}</b>
      <p>{t("Chạm phát một bài rồi khóa máy. Giữ AURA mở ở nền. Các nút điều khiển tùy thiết bị.")}</p></div>
    </div>
    <a className="btn soft" href="/thu-vien"><WifiOff/>{t("Mở Thư viện để nghe offline")}</a>
  </>;
}

export function InstallLink({pwa,show}:{pwa:Pwa;show:()=>void}){
  const t=useText();
  return <button className="installLink" onClick={show}><Smartphone/>{pwa.app?t("Ứng dụng AURA"):t("Cài AURA")}</button>;
}
