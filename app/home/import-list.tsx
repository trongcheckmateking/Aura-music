"use client";
import {useEffect,useRef,useState} from "react";
import {FileInput,ListMusic,Play} from "lucide-react";
import {Box} from "@/app/dialogs";
import {useText} from "@/app/preferences";
import {call,seconds,type Feed} from "@/lib/client";
import type {Song} from "@/lib/music";
import {matchPlaylist,MAX_LIST_BYTES,parsePlaylist,picked,type Match} from "@/lib/playlist-import";
import type {Player} from "./use-player";

type Props={bundled:boolean,play:Player["play"],member:boolean,saved:()=>void,close:()=>void};
export function ImportList({bundled,play,member,saved,close}:Props){
  const t=useText();
  const [text,write]=useState(""),[name,rename]=useState("");
  const [rows,show]=useState<Match[]>([]);
  const [error,report]=useState(""),[busy,setBusy]=useState(false),[saving,setSaving]=useState(false);
  const [after,cursor]=useState(""),[catalog,store]=useState<Song[]>([]);
  const ctl=useRef<AbortController|null>(null);
  useEffect(()=>()=>ctl.current?.abort(),[]);
  const songs=picked(rows);
  const invalid=t("Kiểm tra tệp hoặc văn bản. Tối đa 100 bài và 512 KB.");
  async function preview(file?:File,more=false){
    const controller=new AbortController();
    ctl.current=controller;
    const {signal}=controller;
    setBusy(true);
    report("");
    let parsed;
    try{
      if(file&&file.size>MAX_LIST_BYTES)throw Error();
      const content=file?await file.text():text;
      if(signal.aborted)return;
      if(new Blob([content]).size>MAX_LIST_BYTES)throw Error();
      parsed=parsePlaylist(content);
      if(file){write(content);rename(file.name.replace(/\.[^.]+$/,"").slice(0,60))}
    }catch{report(invalid);setBusy(false);return}
    try{
      // Match on the device. Only fetch the same pages as Discover, in bounded groups.
      let marker=more?after:"";
      const tracks=new Map((more?catalog:[]).map(s=>[s.id,s]));
      for(let n=0;n<10;n++){
        const page:Feed=await call<Feed>("catalog?"+(marker?"after="+encodeURIComponent(marker):""),"GET",undefined,signal);
        for(const song of page.songs)tracks.set(song.id,song);
        marker=page.after||"";
        if(!marker)break;
      }
      if(signal.aborted)return;
      const all=Array.from(tracks.values());
      const matches=matchPlaylist(parsed,all);
      cursor(marker);
      store(all);
      show(matches);
    }catch{if(!signal.aborted)report(t("Không tải được danh mục. Hãy thử lại."))}
    finally{if(!signal.aborted)setBusy(false)}
  }
  async function create(){
    setSaving(true);
    report("");
    try{
      await call("playlists","POST",{name:name.trim(),tracks:songs.map(s=>s.id)});
      saved();
      close();
    }catch(e){report(e instanceof Error?t(e.message):t("Đã xảy ra lỗi."));setSaving(false)}
  }
  const duplicates=rows.filter(row=>row.selected).length-songs.length;
  return <Box label={t("Nhập danh sách")} close={close} block={saving} variant="importList">
    {!rows.length?<><p className="muted">{t("Chọn CSV, TSV hoặc dán mỗi dòng một bài. Tối đa 100 bài. AURA chỉ phát những bản có trong danh mục.")}</p>
      <label className="importFile"><FileInput/>{t("Chọn tệp danh sách")}
        <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" disabled={busy}
          onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void preview(f)}}/>
      </label>
      <label>{t("Tên bài hát - Nghệ sĩ")}
        <textarea rows={5} value={text} disabled={busy} maxLength={MAX_LIST_BYTES} placeholder={t("Tên bài hát - Nghệ sĩ")} onChange={e=>write(e.target.value)}/>
      </label>
      <button className="btn mint" disabled={!text.trim()||busy} onClick={()=>void preview()}>{t("Tìm bài trùng khớp")}</button>
    </>:<>
      <div className="between importCount"><strong><ListMusic/>{songs.length}/{rows.length} {t("bài đã chọn")}</strong>
        <button className="btn soft compact" disabled={busy||saving} onClick={()=>{show([]);report("");store([]);cursor("")}}>{t("Quay lại")}</button>
      </div>
      {!!duplicates&&<p className="muted">{t("Đã bỏ bài trùng")} · {duplicates}</p>}
      {after&&<button className="btn soft" disabled={busy} onClick={()=>void preview(undefined,true)}>{t("Tìm tiếp trong danh mục")} · {catalog.length}</button>}
      <ol className="importMatches">{rows.map(({entry,choices,selected},i)=>
        <li key={i}><strong>{entry.title}</strong>{entry.artist&&<small> · {entry.artist}</small>}
          {choices.length?<select aria-label={entry.title+" · "+(i+1)} value={selected?.id||""} disabled={busy||saving||!!after}
            onChange={e=>show(rows.map((row,n)=>n!==i?row:{...row,selected:choices.find(s=>s.id===e.target.value)}))}>
            <option value="">{t("Chọn bản thu hoặc bỏ qua")}</option>
            {choices.map(s=><option key={s.id} value={s.id}>{s.name} · {seconds(s.duration)} · {s.format} · @{s.handle}</option>)}
          </select>:<small className="noMatch">{t("Chưa tìm thấy")}</small>}
        </li>)}</ol>
      {!after&&<>
        <button className="btn mint" disabled={!songs.length||saving} onClick={()=>{play(songs[0],songs,true);close()}}><Play/>{t("Phát ngay")}</button>
        {member&&(bundled||!songs.some(s=>!s.published))?<div className="saveImport">
          <input aria-label={t("Tên danh sách")} placeholder={t("Tên danh sách")} value={name} maxLength={60} onChange={e=>rename(e.target.value)}/>
          <button className="btn soft" disabled={saving||!songs.length||!name.trim()} onClick={()=>void create()}>{t("Lưu danh sách")}</button>
        </div>:<p className="muted">{t("Cần hồ sơ và bài đã xuất bản để lưu danh sách.")}</p>}
      </>}
    </>}
    {busy&&<p role="status">{t("Đang tải…")}</p>}
    {error&&<p role="alert">{error}</p>}
  </Box>;
}
