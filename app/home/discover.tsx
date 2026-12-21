"use client";
import { MusicShelves } from "@/app/shelves";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { AudioLines, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { genres, moods } from "@/lib/music";
import { GlassEdge } from "@/app/material";
import { Spotlight } from "@/app/liquid-glass";
import { img, Icon, Mark } from "./shared";

export function Discover({view}:HomeProps){
  const t=useText();
  const { route, isHome, openArtist, sharing } = view.navigation;
  const { current, playing, play, playIcon, queue } = view.player;
  const { me, heart } = view.account;
  const { index, setIndex, main, featured, genre, setGenre, mood, setMood, trending, all, lossless, fresh } = view.catalog;
  const { songRow } = view.tracks;

  return (<>
        {(isHome || route==="all")&& <section aria-label={t("Lọc nhạc")}>
          {([["Thể loại",genres,genre,setGenre],["Tâm trạng",moods,mood,setMood]] as const).map(([label,values,value,change])=>
            <div className="filterStrip" role="group" aria-label={t(label)} key={label}>
              {["",...values].map(v=><button key={v} aria-pressed={v===value} onClick={()=>change(v)}>{v?t(v):label==="Thể loại"?t("Mọi thể loại"):t("Mọi tâm trạng")}</button>)}
            </div>)}
        </section>}
        {isHome && !genre && !mood && trending.length>0 && <section><h2 className="sectionTitle">{t("Thịnh hành · 7 ngày")}</h2>
          <div className="list musicFrame">{trending.map(s=>songRow(s,trending))}</div></section>}
        {isHome && featured && (
          <>
            <Spotlight previous={() => setIndex(i => (i + main.length - 1) % main.length)}
              next={() => setIndex(i => (i + 1) % main.length)}>
              <div className="panorama" aria-hidden="true">
                {main.map((s,i) => (
                  <div key={s.id} className={i === index ? "inView" : ""}>
                    <img src={i === 0 && !s.published ? "/highlands.webp" : img(s)} alt=""
                      draggable={false} fetchPriority={i === 0 ? "high" : "low"} />
                  </div>
                ))}
              </div>
              <div className="featurePane optic">
                <GlassEdge src={index || featured.published ? img(featured) : "/highlands.webp"} slide={index}/>
                <div className="featureLabel">
                  <AudioLines size={19} /> {t("TIÊU ĐIỂM")}
                  {!me && <span>{t("Nghe không cần đăng nhập")}</span>}
                </div>
                <div aria-live="polite" aria-atomic="true">
                  <h1 key={featured.id}>{featured.title}</h1>
                  <div className="featureMeta">
                    <button onClick={() => openArtist(featured)}>{featured.name}</button>
                    <i />{t(featured.genre)}<i />
                    <Mark s={featured} />
                  </div>
                </div>
                <div className="heroActions">
                  <button className="btn mint" onClick={() => play(featured, all)}>
                    {playIcon(featured)}
                    {playing && current.id === featured.id ? t("Tạm dừng") : t("Phát ngay")}
                  </button>
                  {heart(featured)}
                  <Icon name={t("Chia sẻ bài hát")} click={() => sharing("song/" + featured.id)}>
                    <Share2 />
                  </Icon>
                </div>
              </div>
              <div className="filmstrip optic" role="group" aria-label={t("Chọn bài tiêu điểm")}>
                <Icon name={t("Tiêu điểm trước")} click={() => setIndex((index + main.length - 1) % main.length)}>
                  <ChevronLeft />
                </Icon>
                {main.map((s, i) => (
                  <button className="slidePreview" key={s.id} onClick={() => setIndex(i)}
                    aria-label={s.title} aria-pressed={i === index} title={s.title}>
                    <img src={img(s)} alt="" draggable={false} />
                  </button>
                ))}
                <Icon name={t("Tiêu điểm sau")} click={() => setIndex((index + 1) % main.length)}>
                  <ChevronRight />
                </Icon>
              </div>
            </Spotlight>
            <MusicShelves openArtist={openArtist} songs={all} current={current} playing={playing} queue={queue}
              play={play} songRow={songRow} t={t}/>
            {fresh.length>0 && <section className="releaseShelf">
              <div className="between sectionTitle">
                <h2>{fresh.some(s=>s.published) ? t("Mới phát hành") : t("Bài hát gợi ý")}</h2>
                <a href="/tat-ca">{t("Xem tất cả")} <ChevronRight size={16} /></a>
              </div>
              <div className="cards">
                {fresh.map((s) => (
                  <article key={s.id} className="release">
                    <button
                      className="cover"
                      aria-label={(current.id === s.id && playing ? t("Tạm dừng")+" " : t("Phát")+" ") + s.title}
                      onClick={() => play(s, fresh)}
                    >
                      <img alt="" src={img(s)} decoding="async" />
                      <span className={current.id === s.id && playing ? "show" : ""}>
                        {playIcon(s)}
                      </span>
                    </button>
                    <div className="caption optic">
                      <GlassEdge src={img(s)}/>
                      <div className="songText">
                        <button className="songTitle" title={s.title} onClick={() => play(s, fresh)}>
                          {s.title}
                        </button>
                        <button className="sub" onClick={() => openArtist(s)}>
                          {s.name}
                        </button>
                      </div>
                      {heart(s)}
                    </div>
                  </article>
                ))}
              </div>
            </section>}
            {lossless.length>0 && <section className="losslessShelf">
              <div className="between sectionTitle">
                <h2>{t("Góc Lossless")}</h2>
                <span className="muted">FLAC & WAV</span>
              </div>
              <div className="list musicFrame">
                {lossless.slice(0, 6).map((s) => songRow(s, lossless))}
              </div>
            </section>}
            {!fresh.length && <div className="sectionTitle">
              <a href="/tat-ca">{t("Xem tất cả")} <ChevronRight size={16} /></a>
            </div>}
          </>
        )}
  </>);
}
