"use client";
import {useText} from "@/app/preferences";
import {useEffect,useState} from "react";
import {call} from "@/lib/client";
import type {Song,Profile} from "@/lib/music";
import type {AlbumRequest} from "@/lib/albums";
import {Box} from "./dialogs";

type List={id:string;name:string;revision:number};
type Detail=List & {songs:Song[]};
export function Follow({person,need}:{person:Profile;need:()=>boolean}){
  const t=useText();
  const [active,set]=useState(false),[error,fail]=useState("");
  useEffect(()=>{let alive=true;void call<Profile[]>("follows").then(d=>{if(alive)set(d.some(p=>p.handle===person.handle))}).catch(()=>{});return()=>{alive=false}},[person.handle]);
  return <><button aria-pressed={active} className="btn soft" onClick={async()=>{
    if(need())return;
    try{await call("follows/"+person.handle,active?"DELETE":"PUT");set(!active);fail("")}
    catch(e){fail((e as Error).message)}
  }}>{active?t("Bỏ theo dõi"):t("Theo dõi")}</button>{error&&<span role="alert">{error}</span>}</>
}
export function Playlists({add,close,play,album}:{add?:Song;close?:()=>void;play:(s:Song,list:Song[])=>void;album?:(request:AlbumRequest)=>void}){
  const t=useText();
  const [lists,set]=useState<List[]>([]),[list,select]=useState<Detail>(),[artists,follow]=useState<Profile[]>([]);
  const [name,rename]=useState(""),[busy,lock]=useState(false),[error,fail]=useState("");
  const load=async(id="")=>{
    const data=await call<List[]>("playlists");set(data);
    if(id){const d=await call<Detail>("playlists/"+id);select(d);rename(d.name)}
    else {select(undefined);rename("")}
  };
  async function task(fn:()=>Promise<void>){
    if(busy)return;
    lock(true);fail("");
    try{await fn()}catch(e){fail((e as Error).message)}finally{lock(false)}
  }
  // A slow initial list request must not clear a name already typed into the form.
  useEffect(()=>{void task(async()=>{
    set(await call<List[]>("playlists"));
    if(!add)follow(await call("follows"));
  })},[]);
  const choose=async(id:string)=>{
    if(!add)return load(id);
    await call("playlists/"+id+"/"+add.id,"PUT");close?.()
  };
  const move=(i:number,j:number)=>task(async()=>{
    if(!list)return;
    const order=list.songs.map(s=>s.id);
    [order[i],order[j]]=[order[j],order[i]];
    await call("playlists/"+list.id,"PATCH",{order,revision:list.revision});await load(list.id)
  });
  const panel=<section className="collection">
    {!add && <h2>{t("Danh sách phát")}</h2>}
    <form className="group" onSubmit={e=>{e.preventDefault();void task(async()=>{
      if(list){await call("playlists/"+list.id,"PATCH",{name});await load(list.id)}
      else {const d=await call("playlists","POST",{name});await choose(d.id)}
    })}}>
      <input aria-label={t("Tên danh sách")} placeholder={t("Tên danh sách")} required maxLength={60} value={name} onChange={e=>rename(e.target.value)}/>
      <button disabled={busy} className="btn mint compact">{list?t("Đổi tên"):add?t("Tạo và thêm"):t("Tạo mới")}</button>
      {list&&<button type="button" className="btn soft compact" onClick={()=>{select(undefined);rename("")}}>{t("Quay lại")}</button>}
    </form>
    {error&&<p role="alert">{error}</p>}
    {!list&&<div className="group">{lists.map(p=><button key={p.id} className="btn soft compact" disabled={busy} onClick={()=>task(()=>choose(p.id))}>{p.name}</button>)}</div>}
    {list&&<><div className="group">
      <button className="btn soft compact" disabled={!list.songs.length} onClick={()=>play(list.songs[0],list.songs)}>{t("Phát tất cả")}</button>
      {album&&<button className="btn soft compact" disabled={!list.songs.length}
        onClick={()=>album({anchor:list.songs[0],playlist:{title:list.name,songs:list.songs}})}>{t("Xem dạng album")}</button>}
      </div>{list.songs.map((s,i)=><div className="collectionRow" key={s.id}>
        <button className="songTitle" onClick={()=>play(s,list.songs)}>{s.title} · {s.name}</button>
        <button aria-label={t("Đưa lên")+" "+s.title} disabled={busy||!i} onClick={()=>move(i,i-1)}>↑</button>
        <button aria-label={t("Đưa xuống")+" "+s.title} disabled={busy||i===list.songs.length-1} onClick={()=>move(i,i+1)}>↓</button>
        <button aria-label={t("Bỏ")+" "+s.title} disabled={busy} onClick={()=>task(async()=>{await call("playlists/"+list.id+"/"+s.id,"DELETE");await load(list.id)})}>{t("Bỏ")}</button>
      </div>)}
      {!list.songs.length&&<p>{t("Chọn một bài đã phát hành rồi nhấn “Thêm vào danh sách”.")}</p>}</>}
    {!add&&<><h2>{t("Đang theo dõi")}</h2><div className="group">{artists.length?artists.map(a=><a key={a.handle} className="btn soft compact" href={"/nghe-si/"+a.handle}>{a.name}</a>):<p>{t("Chọn Theo dõi trên trang nghệ sĩ.")}</p>}</div></>}
  </section>;
  return add && close?<Box label={t("Thêm “")+add.title+"”"} close={close}>{panel}</Box>:panel;
}
