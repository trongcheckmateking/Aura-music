"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { coverFor, type Song } from "@/lib/music";
import { seconds } from "@/lib/client";
import { musicShelves, revealDistance, shelfTarget, type ShelfMode } from "@/lib/shelves";
import { motionOff } from "./material";

type Props={
  songs:Song[];
  current:Song;
  playing:boolean;
  queue:Song[];
  play:(song:Song,list:Song[],force?:boolean)=>void;
  songRow:(song:Song,list:Song[],compact?:boolean)=>ReactNode;
  openArtist:(song:Song)=>void;
  t?:(key:string)=>string;
};
type Group=ReturnType<typeof musicShelves>[number];

function scrollBehavior(){return motionOff()?"instant":"smooth"}

// One measurement on disclosure. A sticky player and pinned lyrics can occupy
// more space than the tab bar, particularly on short screens.
function revealFirst(panel:HTMLDivElement,strip:HTMLDivElement){
  const first=panel.querySelector(".songRow");
  if(!first)return;
  const top=(document.querySelector("header .topBar")?.getBoundingClientRect().bottom ?? 0)+8;
  let bottom=window.innerHeight;
  for(const bar of document.querySelectorAll(".player,.mobileNav,.floatingLyrics")){
    const r=bar.getBoundingClientRect();
    if(r.height>0)bottom=Math.min(bottom,r.top);
  }
  const dy=revealDistance(strip.getBoundingClientRect().top,first.getBoundingClientRect().bottom,top,bottom-10);
  if(dy>0)window.scrollBy({top:dy,behavior:scrollBehavior()});
}

export function MusicShelves({songs,current,playing,queue,play,songRow,openArtist,t=s=>s}:Props){
  const choices=useMemo(()=>({
    genre:musicShelves(songs),artist:musicShelves(songs,"artist")
  }),[songs]);
  const [choice,choose]=useState<ShelfMode>("genre");
  const mode=choices[choice].length?choice:choices.genre.length?"genre":"artist";
  const groups=choices[mode];
  const [open,setOpen]=useState<string|null>(null);
  const strip=useRef<HTMLDivElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  const id=useId();
  const active=groups.find(group=>group.id===open);
  const canSwitch=choices.genre.length>0 && choices.artist.length>0;
  const byArtist=mode==="artist";
  const heading=t(byArtist?"Tuyển tập theo nghệ sĩ":"Tuyển tập theo thể loại");
  const title=({tracks,genres}:Group)=>byArtist?tracks[0].name:
    genres.slice(0,2).map(v=>t(v)).join(" & ")+(genres.length>2?" +"+(genres.length-2):"");

  useLayoutEffect(()=>{
    if(open && panel.current && strip.current)revealFirst(panel.current,strip.current);
  },[open]);

  if(!groups.length)return null;
  function change(next:ShelfMode){
    if(mode===next)return;
    setOpen(null);
    choose(next);
  }
  function move(step:-1|1){
    const el=strip.current;
    const first=el?.children[0], next=el?.children[1];
    if(!el||!first||!next)return;
    const width=next.getBoundingClientRect().left-first.getBoundingClientRect().left;
    const left=shelfTarget(el.scrollLeft,step,width,el.scrollWidth-el.clientWidth);
    el.scrollTo({left,behavior:scrollBehavior()});
  }

  return <section className="mixes" aria-label={heading} data-count={groups.length} data-switch={canSwitch}>
    <div className="between sectionTitle">
      <h2>{canSwitch?t("Tuyển tập"):heading}</h2>
      {canSwitch && <div className="mixSwitch optic" role="group" aria-label={t("Nhóm tuyển tập")} data-mode={mode}>
        <button type="button" aria-pressed={!byArtist} onClick={()=>change("genre")}>{t("Thể loại")}</button>
        <button type="button" aria-pressed={byArtist} onClick={()=>change("artist")}>{t("Nghệ sĩ")}</button>
      </div>}
      <div className="mixStep">
        <button type="button" onClick={()=>move(-1)} aria-label={t("Tuyển tập trước")}><ChevronLeft/></button>
        <button type="button" onClick={()=>move(1)} aria-label={t("Tuyển tập sau")}><ChevronRight/></button>
      </div>
    </div>
    <div ref={strip} key={mode} className="mixStrip">
      {groups.map(group=>{
        const list=group.tracks, lead=list[0], label=title(group);
        const selected=active===group;
        const index=queue.length===list.length && queue.every((s,i)=>s.id===list[i].id)
          ? list.findIndex(s=>s.id===current.id) : -1;
        const inQueue=index>=0, pause=inQueue && playing;
        const art=inQueue ? [list[index],...list.filter(s=>s.id!==current.id)] : list;
        return <article key={group.id} className="mixCard" data-open={selected} data-playing={pause}>
          <img className="mixBackdrop" aria-hidden="true" alt="" src={coverFor(lead)} loading="lazy" decoding="async"/>
          <div className="mixPlate optic" aria-hidden="true"/>
          <div className="mixStack" aria-hidden="true">
            {art.slice(0,3).map(s=><img key={s.id} src={coverFor(s)} alt="" loading="lazy" decoding="async" draggable={false}/>)}
          </div>
          <button type="button" className="mixToggle" aria-expanded={selected}
            aria-controls={id+"-songs"} onClick={()=>setOpen(selected?null:group.id)}>
            <strong title={label}>{label}</strong>
            <span className="mixInfo">{list.length} {t(list.length===1?"bài hát":"bài")} · {seconds(group.duration)}</span>
            {inQueue
              ? <span className="mixNow" title={current.title}>
                  <span className="mixBars" aria-hidden="true"><i/><i/><i/></span>
                  <span>{current.title}</span>
                </span>
              : byArtist && <span className="mixHandle">@{lead.handle}</span>}
            <span className="mixDetails">{selected?t("Thu gọn"):t("Xem bài hát")}<ChevronDown size={16}/></span>
          </button>
          <button type="button" className="mixPlay"
            aria-label={(pause?t("Tạm dừng"):inQueue?t("Tiếp tục phát"):t("Phát tất cả"))+" · "+label+(byArtist?" @"+lead.handle:"")}
            onClick={()=>play(inQueue?current:lead,list,!inQueue)}>
            {pause?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}
          </button>
        </article>;
      })}
    </div>
    <div ref={panel} className="mixSongs musicFrame" id={id+"-songs"} hidden={!active}>
      {active && <>
        <div className="mixHeading">
          <h3>{title(active)}</h3>
          {byArtist && <button type="button" onClick={()=>openArtist(active.tracks[0])}>
            {t("Trang nghệ sĩ")}
          </button>}
        </div>
        <div className="list">{active.tracks.map(s=>songRow(s,active.tracks,true))}</div>
      </>}
    </div>
  </section>;
}
