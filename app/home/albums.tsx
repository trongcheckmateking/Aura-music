"use client";

import { useEffect, useState } from "react";
import { Check, Disc3, Download, FileInput, Headphones, Heart, ListMusic,
  LoaderCircle, Music2, Smartphone, Trash2, Undo2, X } from "lucide-react";
import { Box } from "@/app/dialogs";
import { Playlists } from "@/app/library";
import { useLook } from "@/app/preferences";
import { albumCards, albumKey, albumTitle, localAlbum, sampleFor, remaining, type AlbumRequest } from "@/lib/albums";
import { call, seconds, type Feed } from "@/lib/client";
import { prettyBytes } from "@/lib/capacity";
import { originals, type Song } from "@/lib/music";
import type { HomeProps } from "./use-aura";
import { ImportList } from "./import-list";
import { img } from "./shared";

function Sleeve({song}:{song:Song}){
  return <span className="recordSleeve" aria-hidden="true">
    <span className="recordDisc"/><img src={img(song)} loading="lazy" decoding="async" alt=""/>
  </span>;
}

function Gallery({view}:HomeProps){
  const {t,look}=useLook();
  const {tracks,online}=view.pwa;
  const {all,feed,more,busy}=view.catalog;
  const [offer,setOffer]=useState<Song[]>([]);
  const [phase,setPhase]=useState<"loading"|"ready"|"error">("loading");
  const [retry,reload]=useState(0);
  const [local,filter]=useState(false);
  const device=local && !!tracks.length;
  useEffect(()=>{
    if(!online || device)return;
    const controller=new AbortController();
    setPhase("loading");
    call<Feed>("catalog?","GET",undefined,controller.signal)
      .then(data=>{if(!controller.signal.aborted){setOffer(data.songs);setPhase("ready")}})
      .catch(()=>{if(!controller.signal.aborted)setPhase("error")});
    return ()=>controller.abort();
  },[online,device,retry]);
  const own=albumCards(device ? tracks : [...all,...tracks]);
  const keys=new Set(own.map(albumKey));
  const suggested=albumCards(offer).filter(s=>!keys.has(albumKey(s))).slice(0,12);
  const used=tracks.reduce((n,s)=>n+(s.bytes||0)+(s.coverBytes||0),0);
  const count=(n:number)=>n+" "+t(n===1?"bài hát":"bài");
  function grid(group:Song[],label:string){
    if(!group.length)return null;
    return <section className="albumGroup" aria-label={label}>
      <h2>{label}</h2>
      <div className={"albumGrid"+(group.length===1?" solo":"")}>
        {group.map(anchor=>{
          const sample=sampleFor(anchor), name=albumTitle(anchor);
          const saved=localAlbum(anchor,tracks).length;
          const caption=sample?t("Nhiều nghệ sĩ"):anchor.name;
          return <button key={albumKey(anchor)} className="albumCard"
              aria-label={t("Mở album")+" "+name+" · "+caption}
              onClick={()=>view.navigation.showAlbum({anchor})}>
            {group.length===1&&<img className="blurCover" src={img(anchor)} alt="" aria-hidden="true"/>}
            <Sleeve song={anchor}/>
            <span className="albumWords">
              <span className="albumKind">{sample ? count(originals.length) : t(anchor.album?"Album":"Đĩa đơn")}</span>
              <strong dir="auto">{name}</strong>
              <span dir="auto">{caption}</span>
              {saved>0&&<span className="localBadge"><Check/>{count(saved)} · {t("Trên máy")}</span>}
            </span>
            <span className="openDisc" aria-hidden="true"><ListMusic/>{t("Xem album")}</span>
          </button>;
        })}
      </div>
    </section>
  }
  return <>
    {!!tracks.length&&<div className="deviceLine">
      <button aria-pressed={device} onClick={()=>filter(!device)}><Smartphone/>{t("Trên máy")}
        <span>{count(tracks.length)} · {prettyBytes(used,look.language)}</span>
      </button>
      <a href="/pwa/offline.html" aria-label={t("Mở trình phát ngoại tuyến")}>
        <Headphones/>{t("Nghe ngoại tuyến")}
      </a>
    </div>}
    {grid(own,t(device?"Trên máy":"Album của bạn"))}
    {!device && feed.more&&<button className="btn soft compact" disabled={busy} onClick={more}>{t("Xem thêm")}</button>}
    {!device && online && grid(suggested,t("Khám phá album"))}
    {online && !device && phase==="loading" && !own.length && <p className="albumFeedback" role="status"><LoaderCircle className="spin"/>{t("Đang tải…")}</p>}
    {online && !device && phase==="error" && <button className="btn soft compact" onClick={()=>reload(i=>i+1)}>{t("Thử lại")}</button>}
    {!own.length && ((!online && !tracks.length) || (phase==="ready" && !suggested.length)) &&
      <div className="empty"><Music2/>{t("Chưa có album trên máy.")}<a href="/" className="btn soft">{t("Khám phá nhạc")}</a></div>}
  </>;
}

export function LibraryPage({view}:HomeProps){
  const {t}=useLook();
  const {libraryTab,setLibraryTab,say}=view.navigation;
  const {me,needProfile,likes}=view.account;
  const {play}=view.player;
  const [importing,showImport]=useState(false);
  const [revision,refresh]=useState(0);
  const current=(!me && libraryTab==="lists")?"albums":libraryTab;
  return <div className="musicLibrary">
    <div className="libraryHeading">
      <h1>{t("Thư viện")}</h1>
      <button className="btn soft compact" onClick={()=>showImport(true)}><FileInput/>{t("Nhập danh sách")}</button>
    </div>
    <div className="libraryTabs" role="group" aria-label={t("Thư viện")}>
      <button aria-pressed={current==="albums"} onClick={()=>setLibraryTab("albums")}><Disc3/> {t("Album")}</button>
      <button aria-pressed={current==="likes"} onClick={()=>setLibraryTab("likes")}><Heart/> {t("Yêu thích")} {likes.length>0&&<span>{likes.length}</span>}</button>
      {me&&<button aria-pressed={current==="lists"} onClick={()=>setLibraryTab("lists")}><ListMusic/> {t("Danh sách")}</button>}
    </div>
    {importing&&<ImportList bundled={view.account.account.mediaStorage===false} play={play} member={!!me} close={()=>showImport(false)}
      saved={()=>{refresh(v=>v+1);setLibraryTab("lists");say(t("Đã lưu danh sách."))}}/>}
    {current==="albums"&&<Gallery view={view}/>}
    {current==="lists"&&me&&<Playlists key={revision} play={play} album={view.navigation.showAlbum}/>}
    {!me && current==="albums" && <aside className="guestNote">
      <div><strong>{t("Thư viện trên thiết bị này")}</strong>
        <p>{t("Bài yêu thích không đồng bộ sang thiết bị khác khi dùng chế độ khách.")}</p></div>
      <button className="btn soft" onClick={()=>needProfile("library")}>{t("Dùng tài khoản")}</button>
    </aside>}
  </div>;
}

export function AlbumSheet({view,request}:HomeProps & {request:AlbumRequest}){
  const {anchor,playlist}=request;
  const {t,look}=useLook();
  const {pwa,player,navigation}=view;
  const sample=sampleFor(anchor);
  const [songs,setSongs]=useState<Song[]>(playlist?.songs ?? (sample?originals:[]));
  const [phase,setPhase]=useState<"loading"|"ready"|"error">(playlist||sample?"ready":"loading");
  const [retry,reload]=useState(0);
  const [confirm,ask]=useState(false);
  useEffect(()=>{
    pwa.clear();
    if(playlist||sample)return;
    const ctl=new AbortController();
    if(!pwa.online){setPhase("error");return}
    setPhase("loading");
    call<{songs:Song[]}>("album/"+encodeURIComponent(anchor.id),"GET",undefined,ctl.signal)
      .then(data=>{if(!ctl.signal.aborted){setSongs(data.songs);setPhase("ready")}})
      .catch(()=>{if(!ctl.signal.aborted)setPhase("error")});
    return ()=>ctl.abort();
  },[request,retry,pwa.online]);
  const list=phase==="ready"?songs:localAlbum(anchor,pwa.tracks);
  const localIds=new Set(pwa.tracks.map(s=>s.id));
  const saved=list.filter(s=>localIds.has(s.id));
  const pending=remaining(list,pwa.tracks);
  const size=pending.reduce((sum,s)=>sum+(s.bytes||0),0);
  const unavailable=pwa.worker!=="ready" || !pwa.online || phase!=="ready";
  const label=playlist?.title ?? albumTitle(anchor);
  const title=(s:Song)=>s.title+" · "+s.name;
  const first=list[0];
  const playing=player.playing && list.some(s=>s.id===player.current.id);
  return <Box label={label} close={navigation.close} variant="albumSheet">
    <div className="albumHero">
      <Sleeve song={anchor}/>
      <div><strong>{playlist?t("Danh sách phát"):sample?t("Nhiều nghệ sĩ"):anchor.name}</strong>
        {list.length>0&&<p>{list.length} {t(list.length===1?"bài hát":"bài")} · {seconds(list.reduce((total,s)=>total+s.duration,0))}</p>}
        {!!saved.length && <span className="localBadge"><Check/>{t("Trên máy")} · {saved.length}/{list.length}</span>}
      </div>
    </div>
    {phase==="loading"&&<p className="albumFeedback" role="status"><LoaderCircle className="spin"/>{t("Đang tải…")}</p>}
    {phase==="error"&&<div className="albumFeedback" role="status">{t("Không thể mở đầy đủ album.")}
      {pwa.online&&<button className="btn soft compact" onClick={()=>reload(x=>x+1)}>{t("Thử lại")}</button>}
    </div>}
    {!!first&&<div className="albumTools">
      <button className="btn mint" onClick={()=>player.play(playing?player.current:first,list)}>
        {player.playIcon(playing?player.current:first)}{t(playing?"Tạm dừng":"Phát tất cả")}</button>
      {list.length>1&&!!pending.length&&phase==="ready"&&
        <button className="btn soft" disabled={unavailable||pwa.saving} onClick={()=>pwa.save(list)}>
          <Download/>{t(saved.length?"Tải tiếp album":"Tải cả album")}</button>}
      {saved.length>1&&!pending.length&&<button className="btn soft" disabled={pwa.saving} onClick={()=>ask(true)}>
        <Trash2/>{t("Gỡ bản tải của album")}</button>}
    </div>}
    {(pwa.operation==="downloading"||pwa.operation==="stopping")&&
      <button className="btn soft compact" disabled={pwa.operation==="stopping"} onClick={pwa.cancelDownload}>
        <X aria-hidden="true"/>{t(pwa.operation==="stopping"?"Đang dừng tải…":"Dừng tải nhạc")}
      </button>}
    {confirm&&<div className="albumConfirm" role="group" aria-label={t("Gỡ bản tải của album")}>
      <p>{t("Gỡ các bản trên máy? Bài yêu thích và danh sách phát vẫn được giữ.")}</p>
      <button className="btn soft compact" onClick={()=>ask(false)}><Undo2/>{t("Hủy")}</button>
      <button className="btn red compact" onClick={()=>{ask(false);void pwa.erase(saved)}}>{t("Gỡ")}</button>
    </div>}
    <div role="status" className="albumFeedback">{pwa.message || (pwa.worker==="unavailable"
        ? t("Chưa bật được lưu ngoại tuyến. Hãy mở bằng Chrome hoặc Safari và cho phép lưu dữ liệu trang.")
        : pwa.worker==="preparing" ? t("Đang chuẩn bị bộ nhớ…") : !pwa.online ? t("Ngoại tuyến")
        : phase==="ready" && pending.length>0 && size>0 ? t("Còn tải")+" · "+prettyBytes(size,look.language) : "")}</div>
    <ol className="albumTracks">
      {list.map(s=>{
        const stored=localIds.has(s.id);
        const isPlaying=player.playing && player.current.id===s.id;
        const busy=pwa.working===s.id;
        return <li key={s.id} className={isPlaying?"playing":""}>
          <button className="albumTrack" aria-label={t(isPlaying?"Tạm dừng":"Phát")+" "+title(s)} onClick={()=>player.play(s,list)}>
            <img src={img(s)} alt="" loading="lazy"/>
            <span><strong dir="auto">{s.title}</strong><small dir="auto">{s.name} · {seconds(s.duration)}</small></span>
          </button>
          <button className={"albumSave"+(stored?" stored":"")} aria-label={t(stored?"Gỡ bản tải":"Tải bài")+" "+s.title}
            title={t(stored?"Gỡ bản tải":"Tải bài")} disabled={pwa.saving||(!stored&&unavailable)}
            onClick={()=>{ask(false);if(stored)void pwa.erase([s]);else void pwa.save([s])}}>
            {busy?<LoaderCircle className="spin"/>:stored?<Check/>:<Download/>}
          </button>
        </li>
      })}
    </ol>
  </Box>;
}
