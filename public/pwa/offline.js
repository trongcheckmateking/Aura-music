import {downloaded} from "./collection.js";
import { connectMedia, playbackMode } from "/pwa/media.js";
const get=s=>document.querySelector(s), audio=get("audio");
const state=get("#state");
const empty="Chưa có nhạc trên thiết bị. Khi có mạng, mở Thư viện và chọn Tải về để nghe ngoại tuyến.";
async function init(){
  const songs=await (await fetch("/pwa/playlist.json")).json();
  const cache=await caches.open("aura-originals-1");
  const stored=new Set((await cache.keys()).map(r=>new URL(r.url).pathname));
  const list=[...await downloaded(navigator.onLine),...songs.filter(s=>stored.has(s.source) && stored.has(s.cover))];
  window.addEventListener("online",async()=>{await downloaded(true);location.reload()},{once:true});
  if(!list.length){state.textContent=empty;return;}
  state.textContent="Ngoại tuyến · "+list.length+" bài trên thiết bị";
  let index=0;
  const play=()=>{
    playbackMode();
    audio.play().catch(e=>{
      if(e.name!=="AbortError") state.textContent="Hãy chạm phát hoặc chọn bài khác.";
    });
  };
  const select=(i,start=true)=>{
    index=(i+list.length)%list.length;
    const song=list[index];
    get("h1").textContent=song.title;
    get("#artist").textContent=song.name+" · "+song.format;
    get("#sleeve").src=song.cover;
    buttons.forEach((b,j)=>b.setAttribute("aria-current",String(j===index)));
    audio.src=song.source;
    if(start) play();
  };
  const buttons=list.map((song,i)=>{
    const b=document.createElement("button"),img=document.createElement("img");
    const text=document.createElement("span"),artist=document.createElement("small");
    img.src=song.cover;img.alt="";
    text.textContent=song.title;artist.textContent=song.name;
    text.append(artist);b.append(img,text);
    b.onclick=()=>i===index?(audio.paused ? play():audio.pause()):select(i);
    get("#tracks").append(b);
    return b;
  });
  const previous=()=>select(index-1),next=()=>select(index+1);
  get("#previous").onclick=previous;get("#next").onclick=next;
  get("section").hidden=false;
  audio.addEventListener("ended",()=>{ if(index+1<list.length) next(); });
  connectMedia(audio,{track:()=>list[index],play,previous,next,wake:()=>{}});
  select(0,false);
}
init().catch(()=>{state.textContent="Không đọc được nhạc đã lưu. Hãy kết nối lại rồi mở Thư viện.";});
