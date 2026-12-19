import type { Metadata } from "next";
import {env} from "cloudflare:workers";
import {api} from "./api";
import type {Feed} from "../lib/client";
import {linkFor} from "../lib/routes";

export const origin=()=>new URL(env.AURA_ORIGIN||"https://aura-music-trong.im-trong-0113.chatgpt.site").origin;
export async function details(kind:"song"|"artist",slug:string):Promise<Metadata>{
  const root=origin();
  const url=root+linkFor(kind==="song"?"song/"+slug:"@"+slug);
  const response=await api(new Request(root+"/api/catalog?"+kind+"="+encodeURIComponent(slug)),env);
  if(!response.ok)throw Error("Không tải được dữ liệu trang.");
  const feed=await response.json() as Feed;
  const s=feed.songs[0],artist=feed.person;
  if(kind==="song"?!s:!artist)return {title:"Nội dung không khả dụng · AURA Music",
    description:"Bản phát hành hoặc hồ sơ này hiện không công khai.",robots:{index:false,follow:false}};
  const title=(artist?artist.name:s.title+" – "+s.name)+" · AURA Music";
  const description=(artist?artist.bio||"Nghe các bài hát của "+artist.name+" trên AURA Music.":
    "Nghe "+s.title+" của "+s.name+" · "+s.genre+" · "+s.format+" trên AURA Music.").slice(0,200);
  const image=new URL(artist?.avatar||s?.cover||"/pwa/icon-512.png",root).href;
  return {title,description,alternates:{canonical:url},openGraph:{title,description,url,
    siteName:"AURA Music",type:artist?"profile":"music.song",locale:"vi_VN",images:[{url:image,alt:title}]}};
}
