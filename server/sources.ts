import {type Provider,type OnlineItem,videoId,jamendoId,looksLikeLink} from "../lib/sources";
import {Failure,ensure} from "./audio";
import {limitExternal} from "./operations";

type Row = Record<string,unknown>;
function object(value:unknown): Row {
  return value && typeof value==="object" && !Array.isArray(value)?value as Row:{};
}
function label(value:unknown){
  return typeof value==="string" ? value.trim().slice(0,240) : "";
}
function text(value:unknown){
  const escapes:Record<string,string>={"&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&#39;":"'","&#x27;":"'"};
  return label(value).replace(/&(?:amp|lt|gt|quot|#39|#x27);/g,m=>escapes[m]);
}
function asset(value:unknown,pattern:RegExp){
  if(typeof value!=="string"||value.length>1800)return;
  try {
    const u=new URL(value);
    if(u.protocol==="https:" && !u.username && !u.password && !u.port && pattern.test(u.hostname))return u.href;
  }catch{}
}
function video(row:Row):OnlineItem|null{
  const id=object(row.id).videoId,meta=object(row.snippet);
  const title=text(meta.title),artist=text(meta.channelTitle);
  if(!videoId(id)||!title||!artist)return null;
  const thumbs=object(meta.thumbnails);
  const image=asset(object(thumbs.medium??thumbs.default).url,/^(?:i|img)\.ytimg\.com$/);
  return {provider:"youtube",kind:"video",id,title,artist,image};
}
function track(row:Row):OnlineItem|null{
  const id=String(row.id),title=label(row.name),artist=label(row.artist_name);
  if(!jamendoId(id)||!title||!artist)return null;
  const seconds=Number(row.duration);
  const duration=Number.isSafeInteger(seconds)&&seconds>0?seconds:undefined;
  const image=asset(row.image,/^(?:[a-z0-9-]+\.)*jamendo\.com$/);
  // Only the streaming field is eligible. Never use or relay audiodownload.
  let stream=asset(row.audio,/^(?:[a-z0-9-]+\.)*storage\.jamendo\.com$/);
  if(stream){
    const u=new URL(stream);
    if(u.pathname!=="/" || u.searchParams.get("trackid")!==id || u.searchParams.has("client_id"))stream=undefined;
  }
  return {provider:"jamendo",kind:"track",id,title,artist,image,duration,stream};
}
export function configured(env:Cloudflare.Env){
  return {youtube:!!env.YOUTUBE_API_KEY?.trim(),jamendo:!!env.JAMENDO_CLIENT_ID?.trim()};
}

const unavailable="Nguồn nhạc chưa phản hồi. Hãy thử lại sau.";
async function payload(response:Response){
  if(!response.ok||!response.body||!response.headers.get("content-type")?.toLowerCase().includes("json")){
    await response.body?.cancel();
    throw new Failure(unavailable,response.status===429?429:502);
  }
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let size=0,body="";
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>512*1024){await reader.cancel();throw new Failure(unavailable,502)}
    body+=decoder.decode(value,{stream:true});
  }
  return object(JSON.parse(body+decoder.decode()));
}
export async function searchOnline(req:Request,env:Cloudflare.Env,uid:string,provider:Provider,data:Row,now:number){
  const q=label(data.q).normalize("NFC").replace(/\s+/gu," ");
  ensure(typeof data.q==="string"&&data.q.length<=120 && q.length>=2 && !looksLikeLink(q) &&
    !/[\u0000-\u001f\u007f]/.test(data.q),"Nhập từ 2 đến 120 ký tự.");
  const yt=provider==="youtube";
  const key=(yt?env.YOUTUBE_API_KEY:env.JAMENDO_CLIENT_ID)?.trim();
  ensure(key,"Chưa bật tìm kiếm trực tuyến cho nguồn này.",503);
  const daily=Number(yt?env.AURA_YOUTUBE_SEARCHES_DAY:env.AURA_JAMENDO_SEARCHES_DAY);
  await limitExternal(req,env.DB,uid,provider,Number.isSafeInteger(daily)&&daily>0?daily:yt?40:200,now);
  const url=yt?new URL("https://youtube.googleapis.com/youtube/v3/search"):new URL("https://api.jamendo.com/v3.0/tracks/");
  const headers=new Headers({Accept:"application/json"});
  if(yt){
    headers.set("X-Goog-Api-Key",key);
    url.search=new URLSearchParams({part:"snippet",q,type:"video",maxResults:"12",videoCategoryId:"10",
      safeSearch:"moderate",videoEmbeddable:"true",videoSyndicated:"true",relevanceLanguage:"vi",
      fields:"items(id/videoId,snippet(title,channelTitle,thumbnails))"}).toString();
  }else{
    url.search=new URLSearchParams({client_id:key,format:"json",limit:"12",search:q,audioformat:"mp32",imagesize:"200"}).toString();
  }
  try{
    const result=await payload(await fetch(url,{headers,redirect:"manual",signal:AbortSignal.timeout(6500)}));
    if(!yt && object(result.headers).status!=="success")throw new Failure(unavailable,502);
    const records=yt?result.items:result.results;
    if(!Array.isArray(records))throw new Failure(unavailable,502);
    const items:OnlineItem[]=[];
    for(const row of records.slice(0,12)){
      const hit=yt?video(object(row)):track(object(row));
      if(hit && !items.some(v=>v.id===hit.id) && !JSON.stringify(hit).includes(key))items.push(hit);
    }
    return {provider,items};
  }catch(e){
    if(e instanceof Failure)throw e;
    throw new Failure(unavailable,502);
  }
}
