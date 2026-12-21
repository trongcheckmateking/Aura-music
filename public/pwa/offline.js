import {downloaded} from "./collection.js";
import { connectMedia, playbackMode } from "/pwa/media.js";
const get=s=>document.querySelector(s), audio=get("audio");
const state=get("#state");
try {
  const [level]=JSON.parse(localStorage.getItem("aura:material") || "[]");
  if(Number.isFinite(level) && level>=0 && level<=100)
    document.documentElement.style.setProperty("--clarity",String(level/100));
} catch {}
// This shell is served from Cache Storage without loading React or the catalog.
const labels={
  vi:["Ngoại tuyến","Kết nối lại","Đang tìm nhạc trên thiết bị…","Bài trước","Bài tiếp","bài trên thiết bị","Chưa có nhạc trên thiết bị. Khi có mạng, vào Thư viện, mở album rồi chọn tải cả album hoặc từng bài.","Hãy chạm phát hoặc chọn bài khác.","Không đọc được nhạc đã lưu. Hãy kết nối lại rồi mở Thư viện."],
  en:["Offline","Reconnect","Finding downloads…","Previous","Next","saved tracks","Nothing saved. When online, open an album in Library to download all or individual tracks.","Tap play or choose another song.","Could not read downloads. Reconnect and open Library."],
  ja:["オフライン","再接続","ダウンロードを検索中…","前の曲","次の曲","曲を保存済み","保存した曲がありません。オンラインでライブラリからアルバムを開き、アルバム全体または曲を保存してください。","再生をタップするか、別の曲を選んでください。","読み込めません。再接続してライブラリを開いてください。"],
  ko:["오프라인","다시 연결","저장한 음악 찾는 중…","이전 곡","다음 곡","곡 저장됨","저장한 곡이 없어요. 온라인에서 보관함에서 앨범을 열고 앨범 전체 또는 곡을 다운로드하세요.","재생을 누르거나 다른 곡을 선택하세요.","다시 연결한 후 보관함을 열어 주세요."],
  "zh-Hans":["离线","重新连接","正在查找下载…","上一首","下一首","首已下载","暂无音乐。联网后在曲库中打开专辑，下载整张专辑或单曲。","请点击播放或选择另一首歌曲。","无法读取，请重新连接后打开曲库。"]
};
const root=document.documentElement;
try {
  const look=JSON.parse(localStorage.getItem("aura:appearance:1")||"{}");
  if(Object.hasOwn(labels,look.language))root.lang=look.language;
  if(["inter","roboto","times","system"].includes(look.font))root.dataset.font=look.font;
  if(/^#[a-f0-9]{6}$/i.test(look.color))root.style.setProperty("--chosen",look.color);
  if(localStorage.getItem("aura:theme")==="light"){
    root.dataset.theme="light";
    get('meta[name="theme-color"]').content="#ffffff";
  }
} catch {}
const [offline,reconnect,finding,prev,nextLabel,tracks,empty,playError,readError]=labels[root.lang]||labels.vi;
document.title="AURA Music · "+offline;
state.textContent=finding;
get("header a").textContent=reconnect;
get("#previous").textContent=prev;
get("#next").textContent=nextLabel;
async function init(){
  const songs=await (await fetch("/pwa/playlist.json")).json();
  const cache=await caches.open("aura-originals-1");
  const stored=new Set((await cache.keys()).map(r=>new URL(r.url).pathname));
  const list=[...await downloaded(navigator.onLine),...songs.filter(s=>stored.has(s.source) && stored.has(s.cover))];
  window.addEventListener("online",async()=>{await downloaded(true);location.reload()},{once:true});
  if(!list.length){state.textContent=empty;return;}
  state.textContent=offline+" · "+list.length+" "+(root.lang==="en"&&list.length===1?"saved track":tracks);
  let index=0;
  const play=()=>{
    playbackMode();
    audio.play().catch(e=>{
      if(e.name!=="AbortError") state.textContent=playError;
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
init().catch(()=>{state.textContent=readError;});
