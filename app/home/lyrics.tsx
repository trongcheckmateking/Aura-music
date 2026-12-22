"use client";
import {useEffect,useRef,useState,type RefObject} from "react";
import {FileMusic,MicVocal,Pin,PinOff,Trash2,X} from "lucide-react";
import {activeAt,MAX_LRC_BYTES,parseLyrics,type Line} from "@/lib/lyrics";
import {seconds} from "@/lib/client";
import {useText} from "@/app/preferences";
import {Icon} from "./shared";

type Sheet={lines:Line[],delay:number,raw:string};
const blank:Sheet={lines:[],delay:0,raw:""};
function read(key:string):Sheet {
  try{
    const {raw,delay}=JSON.parse(localStorage.getItem(key)||"{}");
    if(typeof raw==="string")return {raw,lines:parseLyrics(raw),delay:Math.abs(delay)<=10?Number(delay):0};
  }catch{}
  return blank;
}

function useCursor(audio:RefObject<HTMLAudioElement|null>,{lines,delay}:Sheet){
  const [cursor,set]=useState({row:-1,word:-1});
  useEffect(()=>{
    const el=audio.current;
    if(!el||!lines.length){set({row:-1,word:-1});return}
    const timed=lines.some(l=>l.words.length);
    let frame=0,last=0,row=-2,word=-2;
    const tick=()=>{
      const next=activeAt(lines,el.currentTime,delay);
      const w=next<0?-1:activeAt(lines[next].words,el.currentTime,delay);
      if(next!==row||w!==word){row=next;word=w;set({row,word})}
    };
    const run=(now:number)=>{
      if(now-last>=32){tick();last=now}
      frame=requestAnimationFrame(run);
    };
    const sync=()=>{
      tick();
      cancelAnimationFrame(frame);
      if(!document.hidden&&!el.paused&&timed)frame=requestAnimationFrame(run);
    };
    const ctl=new AbortController(),options={signal:ctl.signal};
    for(const name of ["playing","pause","ended","seeked"])el.addEventListener(name,sync,options);
    el.addEventListener("timeupdate",tick,options);
    document.addEventListener("visibilitychange",sync,options);
    sync();
    return ()=>{ctl.abort();cancelAnimationFrame(frame)};
  },[audio,lines,delay]);
  return cursor;
}

type Props={
  audio:RefObject<HTMLAudioElement|null>;
  id:string;
  source:string;
  pinned:boolean;
  pin:(state:boolean)=>void;
  expand?:()=>void;
};
export function Lyrics({audio,id,source,pinned,pin,expand}:Props){
  const t=useText();
  const key="aura:lyrics:"+id;
  const [sheet,update]=useState<Sheet>(()=>read(key));
  const {lines,delay}=sheet;
  const [error,report]=useState("");
  const {row,word}=useCursor(audio,sheet);
  const file=useRef<HTMLInputElement>(null),list=useRef<HTMLDivElement>(null);
  const request=useRef(0);
  useEffect(()=>()=>{request.current++},[]);
  useEffect(()=>{
    const box=list.current;
    const active=box?.children[Math.max(0,row)] as HTMLElement|undefined;
    if(!active||!box)return;
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({top:active.offsetTop-(box.clientHeight-active.offsetHeight)/2,behavior:reduced?"instant":"smooth"});
  },[row,lines]);
  function save(next:Sheet){
    report("");
    update(next);
    try{
      if(next.raw)localStorage.setItem(key,JSON.stringify({raw:next.raw,delay:next.delay}));
      else localStorage.removeItem(key);
    }catch{report(t("Không thể lưu trên thiết bị này."))}
  }
  async function load(f:File){
    const token=++request.current;
    try{
      if(f.size>MAX_LRC_BYTES)throw Error();
      const raw=await f.text(),lyrics=parseLyrics(raw);
      if(!lyrics.length)throw Error();
      if(token===request.current)save({raw,lines:lyrics,delay:0});
    }catch{if(token===request.current)report(t("Cần tệp LRC có mốc thời gian, tối đa 128 KB."))}
  }
  function seek(at:number){
    const el=audio.current;
    if(!el)return;
    if(!el.getAttribute("src"))el.src=source;
    el.currentTime=Math.max(0,at+delay);
  }
  const render=(line:Line,i:number)=>i===row&&line.words.length?
    line.words.map((w,j)=><span key={j} className={j===word?"wordNow":j<word?"wordPast":undefined}>{w.text}</span>):line.text;
  if(expand)return lines.length?<aside className="floatingLyrics glass glass-surface" aria-label={t("Lời bài hát")}>
    <button onClick={expand}><MicVocal size={17}/><span>{row<0?lines[0].text:render(lines[row],row)}</span></button>
    <Icon name={t("Bỏ ghim lời")} click={()=>pin(false)}><X/></Icon>
  </aside>:null;
  return <section className="lyricsSheet" aria-label={t("Lời bài hát")}>
    <input hidden type="file" accept=".lrc,text/plain" aria-label={t("Chọn tệp LRC")} ref={file}
      onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void load(f)}}/>
    {lines.length?<><div className="lyricList" ref={list}>
      {lines.map((line,i)=><button key={i} aria-current={row===i?"true":undefined}
        title={seconds(Math.max(0,line.at+delay))}
        onClick={()=>seek(line.at)}>
        {render(line,i)}
      </button>)}
    </div>
    <div className="lyricTools">
      <Icon name={t("Chọn tệp LRC")} click={()=>file.current?.click()}><FileMusic/></Icon>
      <button aria-label={t("Lời sớm hơn")} disabled={delay<=-10} onClick={()=>save({...sheet,delay:delay-.25})}>−</button>
      <button aria-label={t("Đặt lại độ trễ")} onClick={()=>save({...sheet,delay:0})}>{delay>0?"+":""}{delay.toFixed(2)} s</button>
      <button aria-label={t("Lời muộn hơn")} disabled={delay>=10} onClick={()=>save({...sheet,delay:delay+.25})}>+</button>
      <Icon active={pinned} name={pinned?t("Bỏ ghim lời"):t("Ghim lời")} click={()=>pin(!pinned)}>{pinned?<PinOff/>:<Pin/>}</Icon>
      <Icon name={t("Xóa lời trên máy")} click={()=>{request.current++;save(blank);pin(false)}}><Trash2/></Icon>
    </div></>:<div className="lyricsIntro">
      <MicVocal aria-hidden="true" size={34}/>
      <strong>{t("Lời bài hát")}</strong>
      <p>{t("Mở tệp LRC để theo dõi từng dòng hoặc từng từ. Lời chỉ lưu trên máy này.")}</p>
      <button className="btn soft" onClick={()=>file.current?.click()}><FileMusic/>{t("Chọn tệp LRC")}</button>
    </div>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
