"use client";
import {useText,useLook} from "@/app/preferences";

import {useEffect, useRef, useState, type ReactNode} from "react";
import {Check, Download, Headphones, LoaderCircle, Smartphone, Trash2, Play, Pause, WifiOff, Share, EllipsisVertical} from "lucide-react";
import {downloaded as localSongs,removeTrack,storeTrack} from "../public/pwa/collection.js";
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
const musicCache = "aura-originals-1";
const files = originals.flatMap(song=>[song.cover!,song.source]);
const display = "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)";

export function usePwa() {
  const t=useText();
  const [tracks,setTracks]=useState<Array<Song & {coverBytes?:number}>>([]);
  const [saving,setSaving]=useState(false);
  const [app,setApp]=useState(false);
  const [canPrompt,setPrompt]=useState(false);
  const [worker,setWorker]=useState<"preparing"|"ready"|"unavailable">("preparing");
  const [downloaded,setDownloaded]=useState(false);
  const [progress,setProgress]=useState<number|null>(null);
  const [message,report]=useState("");
  const task=useRef<AbortController|null>(null);
  const [online,setOnline]=useState(true);
  useEffect(()=>{
    if(!message||saving||progress!==null)return;
    const timer=setTimeout(()=>report(""),6000);
    return ()=>clearTimeout(timer);
  },[message,saving,progress]);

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
      if(active && !task.current)try{const list=await localSongs(navigator.onLine);if(active)setTracks(list)}catch{}
      if (!active || task.current) return;
      try {
        const keys = new Set((await (await caches.open(musicCache)).keys()).map(req=>new URL(req.url).pathname));
        if (active && !task.current) setDownloaded(files.every(src=>keys.has(src)));
      } catch { if(active) setWorker("unavailable"); }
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

  async function download() {
    if (task.current || worker!=="ready") return;
    const ctl=new AbortController();
    task.current=ctl;
    setProgress(0);report("");
    try {
      const cache=await caches.open(musicCache);
      // Serial transfers bound memory use to one track. Retry skips complete files.
      for (const [i,src] of files.entries()) {
        ctl.signal.throwIfAborted();
        if (!(await cache.match(src,{ignoreVary:true}))) {
          const res=await fetch(src,{signal:ctl.signal,cache:"no-store"});
          if (res.status!==200 || res.redirected || !/^(audio\/|image\/webp|application\/(?:octet-stream|x-flac))/i.test(res.headers.get("content-type") || ""))
            throw Error("media");
          await cache.put(src,res);
        }
        if (!ctl.signal.aborted) setProgress((i+1)/files.length);
      }
      if (!ctl.signal.aborted) setDownloaded(true);
    } catch(e) {
      if(!ctl.signal.aborted) report(e instanceof DOMException && e.name==="QuotaExceededError"
        ? t("Thiết bị thiếu dung lượng. Hãy giải phóng bộ nhớ rồi tải tiếp.")
        : t("Tải chưa xong. Hãy kiểm tra mạng và nhấn Tải về để tiếp tục."));
    } finally {
      task.current=null;
      setProgress(null);
    }
  }
  async function remove() {
    if(task.current || !window.confirm(t("Gỡ bộ nhạc tải về trên thiết bị này? Danh sách yêu thích vẫn được giữ."))) return;
    try {
      await caches.delete(musicCache);
      setDownloaded(false); report("");
    } catch { report(t("Không thể gỡ bộ nhạc. Hãy thử lại.")); }
  }
  async function save(songs:Song[]){
    if(saving)return;
    if(worker!=="ready"){report(t("Hãy đợi bộ nhớ sẵn sàng rồi tải lại."));return}
    setSaving(true);
    try{
      for(const [i,s] of songs.entries()){
        report(t("Đang tải")+" "+(i+1)+"/"+songs.length+" · "+s.title);
        await storeTrack(s);
        setTracks(await localSongs());
      }
      report(t("Đã lưu trên thiết bị này."));
    }catch(e){
      report(e instanceof Error && /^(Bản |Định dạng |Bài chưa )/.test(e.message)
        ? e.message : t("Tải chưa xong. Kiểm tra mạng, dung lượng và thử lại."));
    }
    finally{setSaving(false)}
  }
  async function erase(song:Song){
    try{await removeTrack(song);setTracks(await localSongs());report(t("Đã gỡ bản tải về."))}
    catch{report(t("Không thể gỡ bản tải về."))}
  }
  return {tracks,save,erase,saving,app,canPrompt,worker,downloaded,progress,message,online,download,remove};
}

type Pwa=ReturnType<typeof usePwa>;
export function LocalTracks({pwa,play}:{pwa:Pwa;play:(s:Song,q:Song[])=>void}){
  const {t,look}=useLook();
  const bytes=pwa.tracks.reduce((n,t)=>n+(t.bytes||0)+(t.coverBytes||0),0);
  return <section className="collection"><h2>{t("Bản thu trên máy")}</h2>
    <p>{pwa.tracks.length} {t("bài ·")} {(bytes/1048576).toLocaleString(look.language,{maximumFractionDigits:2})} {t("MiB · Dùng chung trong trình duyệt này")}</p>
    {pwa.tracks.map(s=><div className="collectionRow" key={s.id}>
      <button className="songTitle" onClick={()=>play(s,pwa.tracks)}>{s.title} · {s.name}</button>
      <button aria-label={t("Gỡ bản tải")+" "+s.title} disabled={pwa.saving} onClick={()=>pwa.erase(s)}>{t("Gỡ")}</button>
    </div>)}
    {!!pwa.tracks.length && <a href="/pwa/offline.html">{t("Mở trình phát ngoại tuyến")}</a>}
  </section>
}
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
      <img src="/pwa/icon-192.png" width="68" height="68" alt=""/>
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
export function OfflinePanel({pwa,play,playing,children}:{pwa:Pwa;play:()=>void;playing:boolean;children:ReactNode}){
  const t=useText();
  const busy=pwa.progress!==null;
  return <section className="offlinePanel" aria-label={t("Nhạc ngoại tuyến")}>
    <div className="offlineAlbum">
      <div className="sleeves" aria-hidden="true">{[2,1,0].map(i=><img key={i} alt="" src={originals[i].cover!}/>)}</div>
      <div><h2>{t("Nghe ngoại tuyến")}</h2><p>{pwa.downloaded?t("Đã lưu 9 bài mẫu AURA trên thiết bị"):t("9 bài mẫu AURA · khoảng 15 MB")}</p></div>
    </div>
    <div className="downloadBtns">
      {pwa.downloaded ? <>
        <button className="btn mint" onClick={play}>{playing?<Pause/>:<Play/>}{playing?t("Tạm dừng"):t("Phát bộ nhạc")}</button>
        <button className="icon" title={t("Gỡ bản tải về")} aria-label={t("Gỡ bản tải về")} onClick={pwa.remove}><Trash2/></button>
      </> : <button className="btn mint" onClick={pwa.download} disabled={busy || !pwa.online || pwa.worker!=="ready"}>
        {busy?<><LoaderCircle className="spin"/>{t("Đang tải")} {Math.floor(pwa.progress!*100)}%</>:<><Download/>{t("Tải về")}</>}
      </button>}
    </div>
    {pwa.downloaded && <details>
      <summary><Check/>{t("Danh sách đã tải")}</summary>
      <div className="list">{children}</div>
      <a href="/pwa/offline.html">{t("Mở trình phát ngoại tuyến riêng")}</a>
    </details>}
    <div role="status" className="downloadStatus">{pwa.message || (pwa.worker==="unavailable"
      ?t("Chưa bật được lưu ngoại tuyến. Hãy mở bằng Chrome hoặc Safari và cho phép lưu dữ liệu trang.")
      :pwa.worker==="preparing"?t("Đang chuẩn bị bộ nhớ…"):!pwa.online && !pwa.downloaded?t("Kết nối mạng để tải bộ nhạc."):"")}</div>
  </section>;
}
