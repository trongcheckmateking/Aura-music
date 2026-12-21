"use client";

import {useLayoutEffect,useState} from "react";
import {AudioLines,Disc3,ExternalLink,Headphones,Link2,LoaderCircle,Play,Search,Video} from "lucide-react";
import {sourceNames,providerPage,embedLink,externalSearch,type OnlineItem} from "@/lib/sources";
import {seconds} from "@/lib/client";
import {useText} from "@/app/preferences";
import {Box} from "@/app/dialogs";
import type {HomeProps} from "./use-aura";

const external={target:"_blank",rel:"noopener noreferrer"} as const;
const icons={aura:AudioLines,youtube:Video,jamendo:Disc3};

function OnlinePlayer({view,hit}:HomeProps & {hit:OnlineItem}){
  const t=useText();
  const [failed,fail]=useState(false);
  const {first,second}=view.player;
  const {select}=view.navigation.sources;
  const provider=sourceNames[hit.provider];
  const direct=hit.provider==="jamendo" && !!hit.stream && !failed;
  useLayoutEffect(()=>{
    const decks=[first.current,second.current];
    const close=()=>select(undefined);
    const hidden=()=>{if(document.hidden)close()};
    for(const deck of decks){
      deck?.pause();
      deck?.addEventListener("play",close);
    }
    document.addEventListener("visibilitychange",hidden);
    window.addEventListener("pagehide",close);
    return ()=>{
      for(const deck of decks)deck?.removeEventListener("play",close);
      document.removeEventListener("visibilitychange",hidden);
      window.removeEventListener("pagehide",close);
    };
  },[first,second,select]);
  return <Box label={hit.title} close={()=>select(undefined)} variant="onlinePlayer">
    <div className="creditLine">
      <strong dir="auto">{hit.artist||provider}</strong>
      <a href={providerPage(hit)} {...external}>{t("Mở trên")} {provider} <ExternalLink/></a>
    </div>
    {direct?<audio aria-label={hit.title} controls controlsList="nodownload" preload="none"
      src={hit.stream} onError={()=>fail(true)}/>:
      <iframe title={provider+" · "+hit.title} src={embedLink(hit)} allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        allow="autoplay; encrypted-media; fullscreen" className={hit.provider}/>}
    <p>{t("Chỉ nghe trực tuyến. Nếu không phát được, hãy mở trên trang gốc.")}</p>
  </Box>;
}

function OnlineRow({hit,view,index}: HomeProps & {hit:OnlineItem;index:number}){
  const t=useText();
  const Icon=icons[hit.provider];
  const [failedImage,setFailedImage]=useState<string>();
  const name=sourceNames[hit.provider];
  const title=hit.artist?hit.title:t(hit.kind==="playlist"?"Danh sách phát":hit.kind==="album"?"Album":"Liên kết")+" "+name;
  return <li className="streamLine">
    <button className="streamPlay" onClick={()=>view.navigation.sources.select(hit)}
      aria-label={t("Mở trình phát")+" "+name+" · "+title}>
      <span className={"streamCover"+(hit.provider==="youtube" && hit.image?" videoArt":"")} data-tone={index%5} aria-hidden="true">
        {hit.image&&hit.image!==failedImage?<img loading="lazy" referrerPolicy="no-referrer" src={hit.image} alt="" onError={()=>setFailedImage(hit.image)}/>:<Icon/>}
      </span>
      <span className="streamMeta"><strong dir="auto" title={title}>{title}</strong><span dir="auto">{hit.artist||name}{!!hit.duration&&" · "+seconds(hit.duration)}</span></span>
      <span className="streamPlayIcon"><Play fill="currentColor"/></span>
    </button>
    <a className="sourceLink" href={providerPage(hit)} {...external} title={t("Mở trên")+" "+name}
      aria-label={t("Mở trên")+" "+name+" · "+title}><ExternalLink/></a>
  </li>;
}

export function MusicSources({view}:HomeProps){
  const t=useText();
  const {isHome,isSearch,sources,query,searchRef}=view.navigation;
  const {source,change,term,answer,link,items,invalid,available,selected}=sources;
  if(!isHome&&!isSearch)return null;
  const name=sourceNames[source];
  const loading=answer?.status==="loading";
  const canQuery=term.length>=2 && term.length<=120 && !invalid && !link;
  const online=view.pwa.online;
  const focus=()=>{window.scrollTo(0,0);searchRef.current?.focus({preventScroll:true})};
  const tabs=<div role="group" className="musicSources" aria-label={t("Nguồn nhạc")}>
    {(["aura","youtube","jamendo"] as const).map(key=>{
      const Icon=icons[key];
      return <button key={key} aria-pressed={source===key} aria-label={key==="aura"?"AURA Originals":sourceNames[key]}
        onClick={()=>{if(source!==key){change(key,query);window.scrollTo(0,0)}}}>
        {key==="aura"?<span className="auraMark" aria-hidden="true"/>:<Icon/>}
        {key==="aura"?<span>AURA<span className="fullBrand"> Originals</span></span>:sourceNames[key]}
      </button>
    })}
  </div>;
  if(source==="aura")return tabs;
  return <>
    {tabs}
    <section className="onlineSource" aria-label={name}>
      <div className="onlineHeading">
        <div>
          <h1>{name}</h1>
          <p>{t(source==="youtube"?"Tìm video nhạc hoặc dán liên kết YouTube.":"Tìm nhạc độc lập hoặc dán liên kết Jamendo.")}</p>
        </div>
        <div className="onlineTools">
          {link?<button className="btn mint" disabled={!online} onClick={()=>sources.select(items[0])}><Play/>{t("Mở trình phát")}</button>
          :!canQuery?<button className="btn soft" onClick={focus}><Search/>{t("Nhập tên hoặc liên kết")}</button>
          :<>
            {!!available&&<button className="btn mint" disabled={loading||!online} onClick={sources.submit}>
              {loading?<LoaderCircle className="spin"/>:<Search/>}{t("Tìm tại đây")}
            </button>}
            <a className="btn soft" href={externalSearch(source,term)} {...external}><ExternalLink/>{t("Tìm trên")} {name}</a>
          </>}
        </div>
      </div>
      <div className="sourceInfo" role="status">
        {!online?t("Ngoại tuyến"):
          invalid?t("Liên kết chưa được hỗ trợ. Dùng liên kết video YouTube hoặc bài hát, album trên Jamendo."):
          link?t("Đã nhận liên kết. Chọn mở trình phát để nghe."):
          term.length>120?t("Tên cần tìm tối đa 120 ký tự."):
          loading?t("Đang tìm…"):
          answer?.status==="limited"?t("Đã hết lượt tìm trong ứng dụng. Hãy thử lại sau hoặc tìm trên trang gốc."):
          answer?.status==="failed"?t("Chưa kết nối được. Hãy thử lại hoặc mở trang gốc."):
          answer?.status==="ready"?t("Kết quả từ")+" "+name+" · "+items.length:
          available===undefined?t("Đang tải…"):
          available?t("Chọn tìm để gửi từ khóa đến")+" "+name+".":
          t("Đang tìm trong tuyển chọn. Để tìm thêm, mở trang gốc rồi sao chép liên kết về đây.")}
      </div>
      {!loading&&!invalid&&term.length<=120&&!link&&answer?.status!=="ready"&&
        <h2 className="curation"><Headphones/>{t("Tuyển chọn")} · {name}</h2>}
      {!loading && !invalid && (term.length<=120||link)&& (items.length?
        <ol className="streamList">{items.map((hit,i)=>
          <OnlineRow key={hit.provider+hit.kind+hit.id} view={view} index={i} hit={hit}/>)}</ol>:
        <p className="sourceEmpty">{t("Chưa có bài phù hợp. Thử tên khác hoặc dán liên kết.")}</p>)}
      <div className="sourceNote">
        <Link2/><span>{t("Chỉ phát trực tuyến. Tải về trong album AURA.")}{" "}
        <a href="/rieng-tu" {...external}>{t("Quyền riêng tư")}</a>{" · "}
        <a href={source==="youtube"?"https://www.youtube.com/t/terms":"https://www.jamendo.com/legal/terms-of-use"} {...external}>
          {t("Điều khoản")} {name}</a></span>
      </div>
    </section>
    {selected && <OnlinePlayer key={selected.provider+selected.id} view={view} hit={selected}/>}
  </>;
}
