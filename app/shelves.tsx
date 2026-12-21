"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { coverFor, type Song } from "@/lib/music";
import { seconds } from "@/lib/client";
import { musicShelves } from "@/lib/shelves";
import { motionOff } from "./material";

type Props={
  songs:Song[];
  current:Song;
  playing:boolean;
  queue:Song[];
  play:(song:Song,list:Song[],force?:boolean)=>void;
  songRow:(song:Song,list:Song[],compact?:boolean)=>ReactNode;
  t?:(key:string)=>string;
};

export function GenreShelves({songs,current,playing,queue,play,songRow,t=s=>s}:Props){
  const groups=useMemo(()=>musicShelves(songs),[songs]);
  const [open,setOpen]=useState<number|null>(null);
  const strip=useRef<HTMLDivElement>(null);
  const id=useId();
  if(!groups.length)return null;
  const active=groups.find(group=>group.id===open);
  const title=(genres:string[])=>genres.slice(0,2).map(v=>t(v)).join(" & ")+
    (genres.length>2?" +"+(genres.length-2):"");
  function move(step:number){
    const el=strip.current;
    const next=el?.children[1] as HTMLElement|undefined;
    if(!el||!next)return;
    const width=next.offsetLeft-(el.children[0] as HTMLElement).offsetLeft;
    const index=Math.round(el.scrollLeft/width);
    const end=el.scrollWidth-el.clientWidth;
    const x=step>0 && el.scrollLeft>=end-2 ? 0 :
      step<0 && el.scrollLeft<2 ? end : (index+step)*width;
    el.scrollTo({left:x,behavior:motionOff()?"instant":"smooth"});
  }
  return <section className="mixes" aria-labelledby={id+"-name"} data-count={groups.length}>
    <div className="between sectionTitle">
      <h2 id={id+"-name"}>{t("Tuyển tập theo thể loại")}</h2>
      <div className="mixStep">
        <button type="button" onClick={()=>move(-1)} aria-label={t("Tuyển tập trước")}><ChevronLeft/></button>
        <button type="button" onClick={()=>move(1)} aria-label={t("Tuyển tập sau")}><ChevronRight/></button>
      </div>
    </div>
    <div ref={strip} className="mixStrip">
      {groups.map(group=>{
        const list=group.tracks, label=title(group.genres);
        const selected=active===group;
        const inQueue=queue.length===list.length && queue.every((s,i)=>s.id===list[i].id) &&
          list.some(s=>s.id===current.id);
        const pause=inQueue && playing;
        return <article key={group.id} className="mixCard" data-open={selected}>
          <img className="mixBackdrop" aria-hidden="true" alt="" src={coverFor(list[0])} decoding="async"/>
          <div className="mixPlate optic" aria-hidden="true"/>
          <div className="mixStack" aria-hidden="true">
            {list.slice(0,3).map(s=><img key={s.id} src={coverFor(s)} alt="" decoding="async" draggable={false}/>)}
          </div>
          <button type="button" className="mixToggle" aria-expanded={selected}
            aria-controls={id+"-songs"} onClick={()=>setOpen(selected?null:group.id)}>
            <strong>{label}</strong>
            <span>{list.length} {t(list.length===1?"bài hát":"bài")} · {seconds(group.duration)}</span>
            <span className="mixDetails">{selected?t("Thu gọn"):t("Xem bài hát")}<ChevronDown size={16}/></span>
          </button>
          <button type="button" className="mixPlay" aria-label={(pause?t("Tạm dừng"):t("Phát tất cả"))+" · "+label}
            onClick={()=>play(inQueue?current:list[0],list,!inQueue)}>
            {pause?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}
          </button>
        </article>;
      })}
    </div>
    <div className="mixSongs musicFrame" id={id+"-songs"} hidden={!active}>
      {active && <>
        <h3>{title(active.genres)}</h3>
        <div className="list">{active.tracks.map(s=>songRow(s,active.tracks,true))}</div>
      </>}
    </div>
  </section>;
}
