"use client";
import {useText} from "@/app/preferences";

import {useState,type SyntheticEvent} from "react";
import {Clock3,Disc3,MicVocal} from "lucide-react";
import {Lyrics} from "./lyrics";
import {TransitionPanel} from "./transition-panel";
import type {HomeProps} from "./use-aura";
import { go } from "@/lib/routes";
import { AudioLines, SkipBack, SkipForward, Shuffle, Repeat, Repeat1, Volume2, VolumeX, ListMusic, Share2, LoaderCircle, Headphones } from "lucide-react";
import { formatLabel } from "@/lib/music";
import { Box } from "@/app/dialogs";
import { Studio } from "@/app/studio";
import { Timeline } from "@/app/timeline";
import { CoverLens } from "@/app/liquid-glass";
import { img, Icon } from "./shared";

export function Player({view}:HomeProps){
  const t=useText();
  const { modal, open, select, say, close, openArtist, sharing } = view.navigation;
  const { current, queue, playing, setPlaying, total, length, volume, shuffled, shuffle, loop, repeat, loading, buffer, studio, audio, qualityMode, start, play, jump, sound, ready, playIcon } = view.player;
  const { needProfile, heart } = view.account;
  const { songRow } = view.tracks;
  const pwa = view.pwa;
  const [lyrics,showLyrics]=useState(false);
  const [pinned,pin]=useState(false);
  const mix=view.player.mix;
  const lyricProps={audio,id:current.id,source:qualityMode.url(current),pinned,pin};
  const control = (
    <div className="controls">
      <Icon
        name={t("Phát ngẫu nhiên")}
        active={shuffled}
        click={() => shuffle(!shuffled)}
      >
        <Shuffle />
      </Icon>
      <Icon name={t("Bài trước")} click={() => jump(-1)}>
        <SkipBack fill="currentColor" />
      </Icon>
      <Icon
        name={playing ? t("Tạm dừng") : t("Phát")}
        custom="playBig"
        click={() => play(current)}
      >
        {loading ? <LoaderCircle className="spin" /> : playIcon(current)}
      </Icon>
      <Icon name={t("Bài tiếp theo")} click={() => jump(1)}>
        <SkipForward fill="currentColor" />
      </Icon>
      <Icon
        name={[t("Bật lặp danh sách"), t("Bật lặp một bài"), t("Tắt lặp")][loop]}
        active={!!loop}
        click={() => {
          repeat((loop + 1) % 3);
          say([t("Lặp danh sách"), t("Lặp một bài"), t("Đã tắt lặp")][loop]);
        }}
      >
        {loop === 2 ? <Repeat1 /> : <Repeat />}
      </Icon>
    </div>
  );
  const timeline = (
    <Timeline
      key={"time-" + current.id}
      audio={audio}
      source={qualityMode.url(current)}
      total={total}
    />
  );
  const quality = (
    <button
      className="quality"
      title={t("Thông tin âm thanh")}
      onClick={() => open("quality")}
    >
      <AudioLines />
      {qualityMode.url(current)===current.source?t(formatLabel(current)):"Opus"}
    </button>
  );
  return (<>
      <div className="glassAmbient" aria-hidden="true"><img key={current.id} src={img(current)} alt="" decoding="async" /></div>
      {[view.player.first,view.player.second].map((deck,index)=><audio
        key={index}
        ref={deck}
        data-current={deck===audio?"true":undefined}
        playsInline
        preload="none"
        {...(deck!==audio?{}:{
        onPlay:() => {
          setPlaying(true);
          studio.current?.wake();
        },
        onPause:() => {if(!deck.current?.ended)setPlaying(false)},
        onPlaying:() => buffer(false),
        onCanPlay:() => buffer(false),
        onWaiting:() => buffer(true),
        onLoadedMetadata:(e:SyntheticEvent<HTMLAudioElement>) => {
          if (Number.isFinite(e.currentTarget.duration))
            length(e.currentTarget.duration);
        },
        onEnded:() => jump(1, true),
        onError:() => {
          buffer(false);
          if(audio.current?.getAttribute("src")?.endsWith("/opus")){
            audio.current.src=current.source;start();return;
          }
          if (audio.current?.getAttribute("src"))
            say(t("Không thể phát bản thu. Hãy thử lại."));
        }})}
      />)}
      <footer style={ready?undefined:{display:"none"}} className={"player glass glass-surface" + (playing ? " playing" : "")}>
        <CoverLens src={img(current)} />
        <div className="playerInside">
          <div className="now">
            <button
              className="miniCover"
              aria-label={t("Mở trình phát")}
              onClick={() => open("player")}
            >
              <img key={current.id} src={img(current)} alt="" />
            </button>
            <div className="songText">
              <button className="songTitle" onClick={() => open("player")}>
                {current.title}
              </button>
              <button className="sub" onClick={() => openArtist(current)}>
                {current.name}
              </button>
            </div>
            {heart(current)}
          </div>
          <div className="center">
            {control}
            {timeline}
          </div>
          <div className="tools">
            {quality}
            <Studio
              ref={studio}
              decks={[view.player.first,view.player.second]}
              audio={audio}
              song={current}
              playing={playing}
              toggle={() => play(current)}
              visible={modal === "studio"}
              show={() => open("studio")}
              close={close}
            />
            <Icon name={t("Hàng chờ")} click={() => open("queue")}>
              <ListMusic />
            </Icon>
            <Icon
              name={volume ? t("Tắt tiếng") : t("Bật tiếng")}
              click={() => sound(volume ? 0 : 0.8)}
            >
              {volume ? <Volume2 /> : <VolumeX />}
            </Icon>
            <input
              aria-label={t("Âm lượng")}
              type="range"
              min={0}
              max={1}
              step=".01"
              value={volume}
              style={{ "--pos": volume * 100 + "%" } as any}
              onChange={(e) => sound(+e.target.value)}
            />
          </div>
        </div>
      </footer>
      {pinned&&modal!=="player"&&<Lyrics key={current.id} {...lyricProps} expand={()=>{showLyrics(true);open("player")}}/>}
      {modal==="transitions"&&<TransitionPanel mix={mix} close={()=>open("player")}/>}
      {modal === "queue" && (
        <Box label={t("Hàng chờ phát")} close={close}>
          <div className="list queue">
            {queue.map((s) => songRow(s, queue, true))}
          </div>
        </Box>
      )}
      {modal === "quality" && (
        <Box label={t("Chất lượng âm thanh")} close={close}>
          <div className="photoRow">
            <Headphones size={42} />
            <div>
              <h3>{current.title}</h3>
              <p>
                {[t(formatLabel(current)), current.detail].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <label>{t("Chất lượng phát")}<select value={qualityMode.economy?"opus":"original"} onChange={e=>qualityMode.change(e.target.value==="opus")}>
            <option value="original">{t("Gốc")}</option><option value="opus">{t("Tiết kiệm dữ liệu · Opus")}</option>
          </select></label>
          <p className="muted">{qualityMode.url(current)===current.source?t("Phát bản gốc"):t("Phát Opus")}{t(". AURA dùng bản gốc nếu chưa có Opus hoặc thiết bị chưa hỗ trợ.")}</p>
          {current.published>0&&<><button className="btn soft" onClick={()=>{select(current);if(!needProfile())open("playlist")}}>{t("Thêm vào danh sách")}</button>
          <button className="btn soft" disabled={pwa.saving} onClick={()=>{close();void pwa.save([current])}}>{t("Tải về máy")}</button></>}
        </Box>
      )}
      {modal === "player" && (
        <Box label={t("Đang phát")} close={close} variant="listening" tools={<div className="playerActions">
          <Icon active={lyrics} name={lyrics?t("Ảnh bìa"):t("Lời bài hát")} click={()=>showLyrics(!lyrics)}>
            {lyrics?<Disc3/>:<MicVocal/>}
          </Icon>
          <Icon active={!!(mix.fade||mix.sleep)} name={t("Chuyển bài và hẹn giờ")} click={()=>open("transitions")}><Clock3/></Icon>
        </div>}>
          <div aria-hidden="true" className="coverGlow"><img src={img(current)} alt="" /></div>
          {lyrics?<Lyrics key={current.id} {...lyricProps}/>:<img key={"art-" + current.id} className="bigArt" src={img(current)} alt="" />}
          <div className="between">
            <div className="songText">
              <button
                className="songTitle"
                onClick={() => {
                  go("song/" + current.id);
                  close();
                }}
              >
                {current.title}
              </button>
              <button className="sub" onClick={() => openArtist(current)}>
                {current.name}
              </button>
            </div>
            {quality}
            {heart(current)}
          </div>
          {timeline}
          {control}
          <div className="between">
            <button className="btn soft" onClick={() => open("queue")}>
              <ListMusic />
              {t("Hàng chờ")}
            </button>
            <button className="btn soft" onClick={() => open("studio")}>
              EQ
            </button>
            <Icon name={t("Chia sẻ")} click={() => sharing("song/" + current.id)}>
              <Share2 />
            </Icon>
          </div>
          <div className="group playerVolume">
            <Icon name={volume ? t("Tắt tiếng") : t("Bật tiếng")} click={() => sound(volume ? 0 : 0.8)}>
              {volume ? <Volume2 /> : <VolumeX />}
            </Icon>
            <input type="range" min={0} max={1} step={.01} aria-label={t("Âm lượng")} value={volume}
              style={{ "--pos": volume * 100 + "%" } as any} onChange={(e) => sound(+e.target.value)} />
          </div>
        </Box>
      )}
  </>);
}
