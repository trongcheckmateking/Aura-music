import {normalize} from "./music.ts";

export type Provider = "youtube" | "jamendo";
export type Source = "aura" | Provider;
export const sourceNames = {aura:"AURA",youtube:"YouTube",jamendo:"Jamendo"} as const;
export type Support = Record<Provider,boolean>;
// Deliberately separate from Song. External items have no R2 key, download or AURA plays.
export type OnlineItem = {
  provider:Provider;
  id:string;
  kind:"video"|"track"|"album"|"playlist";
  title:string;
  artist:string;
  stream?:string;
  duration?:number;
  image?:string;
};
export const videoId = (id:unknown):id is string => typeof id==="string" && /^[a-zA-Z0-9_-]{11}$/.test(id);
export const jamendoId = (id:unknown):id is string => typeof id==="string" && /^[1-9]\d{0,11}$/.test(id);
const playlistId=(s:string)=>/^[a-zA-Z0-9_-]{10,100}$/.test(s);
const item=(provider:Provider,kind:OnlineItem["kind"],id:string):OnlineItem=>
  ({provider,kind,id,title:sourceNames[provider],artist:""});

export function looksLikeLink(value:string){
  return /^(?:[a-z][\w+.-]*:|\/\/|www\.|(?:m\.|music\.)?youtube\.com\/|youtu\.be\/|jamendo\.com\/|jamen\.do\/)/i.test(value.trim());
}
// Only extract opaque IDs. Never forward a pasted URL, tracking parameters, or arbitrary hosts.
export function parseSourceLink(value:string): OnlineItem | null {
  const raw=value.trim();
  if(!looksLikeLink(raw)||raw.length>2048||/[\u0000-\u0020\\]/.test(raw))return null;
  let u:URL;
  try{u=new URL(/^https?:\/\//i.test(raw)?raw:"https://"+raw)}catch{return null}
  if(!["http:","https:"].includes(u.protocol)||u.username||u.password||u.port)return null;
  const host=u.hostname;
  const parts=u.pathname.split("/").filter(Boolean);
  const [first,second]=parts;
  if(host==="youtu.be"||host==="www.youtu.be"){
    return parts.length===1 && videoId(first)?item("youtube","video",first):null;
  }
  if(["www.youtube.com","youtube.com","m.youtube.com","music.youtube.com","www.youtube-nocookie.com"].includes(host)){
    if(first==="playlist" && parts.length===1){
      const id=u.searchParams.get("list")||"";
      return playlistId(id)?item("youtube","playlist",id):null;
    }
    const id=first==="watch"&&parts.length===1?u.searchParams.get("v"):
      ["embed","shorts","live"].includes(first)&&parts.length===2?second:null;
    return videoId(id)?item("youtube","video",id):null;
  }
  if(host==="jamen.do"&&parts.length===2&&["a","t"].includes(first)&&jamendoId(second))
    return item("jamendo",first==="a"?"album":"track",second);
  if(["www.jamendo.com","jamendo.com","music.jamendo.com"].includes(host)){
    if(/^[a-z]{2}(?:-[a-z]{2})?$/i.test(first))parts.shift();
    const [kind,id]=parts;
    if((kind==="track"||kind==="album") && jamendoId(id))return item("jamendo",kind,id);
  }
  return null;
}

export function providerPage(hit:OnlineItem){
  if(hit.provider==="youtube"){
    if(hit.kind==="video" && videoId(hit.id))return "https://www.youtube.com/watch?v="+hit.id;
    if(hit.kind==="playlist" && playlistId(hit.id))return "https://www.youtube.com/playlist?list="+hit.id;
  }
  if(hit.provider==="jamendo" && (hit.kind==="track"||hit.kind==="album") && jamendoId(hit.id))
    return "https://www.jamendo.com/"+hit.kind+"/"+hit.id;
  throw Error("Invalid media id");
}
export function embedLink(hit:OnlineItem){
  providerPage(hit);
  if(hit.provider==="youtube")return "https://www.youtube-nocookie.com/embed/"+
    (hit.kind==="playlist"?"videoseries?list="+hit.id+"&":hit.id+"?")+"playsinline=1&autoplay=0";
  return "https://widgets.jamendo.com/v3/"+hit.kind+"/"+hit.id+"?autoplay=0&layout=standard&theme=dark&tracklist=true";
}
export function externalSearch(provider:Provider,query:string){
  return (provider==="youtube"?"https://www.youtube.com/results?search_query=":"https://www.jamendo.com/search?q=")
    +encodeURIComponent(query.trim());
}

// Editor-selected public links, never media files or scraped search results.
export const picks:Record<Provider,OnlineItem[]>={
  youtube:[
    ["FN7ALfpGxiI","Nơi này có anh","Sơn Tùng M-TP"],
    ["n6Pnzi6r9NU","Bước qua mùa cô đơn","Vũ."],
    ["ddaEtFOsFeM","Bài này chill phết","Đen ft. MIN"],
    ["yKNxeF4KMsY","Yellow","Coldplay"],
    ["60ItHLz5WEA","Faded","Alan Walker"],
  ].map(([id,title,artist])=>({...item("youtube","video",id),title,artist})),
  jamendo:[
    ["1848357","Mañana será tarde","Fankel"],
    ["1451048","Pandora","Alien Waves"],
    ["368185","Springtime Eve","Alexander Klein"],
  ].map(([id,title,artist])=>({...item("jamendo","track",id),title,artist})),
};
export function localPicks(provider:Provider,term:string){
  const words=normalize(term).split(" ");
  return picks[provider].filter(s=>{
    const text=normalize(s.title+" "+s.artist);
    return words.every(word=>text.includes(word));
  });
}
