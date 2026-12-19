"use client";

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
  const { modal, open, select, say, close, openArtist, sharing } = view.navigation;
  const { current, queue, playing, setPlaying, total, length, volume, shuffled, shuffle, loop, repeat, loading, buffer, studio, audio, qualityMode, start, play, jump, sound, ready, playIcon } = view.player;
  const { needProfile, heart } = view.account;
  const { songRow } = view.tracks;
  const pwa = view.pwa;
  const control = (
    <div className="controls">
      <Icon
        name="Phát ngẫu nhiên"
        active={shuffled}
        click={() => shuffle(!shuffled)}
      >
        <Shuffle />
      </Icon>
      <Icon name="Bài trước" click={() => jump(-1)}>
        <SkipBack fill="currentColor" />
      </Icon>
      <Icon
        name={playing ? "Tạm dừng" : "Phát"}
        custom="playBig"
        click={() => play(current)}
      >
        {loading ? <LoaderCircle className="spin" /> : playIcon(current)}
      </Icon>
      <Icon name="Bài tiếp theo" click={() => jump(1)}>
        <SkipForward fill="currentColor" />
      </Icon>
      <Icon
        name={["Bật lặp danh sách", "Bật lặp một bài", "Tắt lặp"][loop]}
        active={!!loop}
        click={() => {
          repeat((loop + 1) % 3);
          say(["Lặp danh sách", "Lặp một bài", "Đã tắt lặp"][loop]);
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
      title="Thông tin âm thanh"
      onClick={() => open("quality")}
    >
      <AudioLines />
      {qualityMode.url(current)===current.source?formatLabel(current):"Opus"}
    </button>
  );
  return (<>
      <div className="glassAmbient" aria-hidden="true"><img key={current.id} src={img(current)} alt="" decoding="async" /></div>
      <audio
        ref={audio}
        playsInline
        preload="none"
        onPlay={() => {
          setPlaying(true);
          studio.current?.wake();
        }}
        onPause={() => setPlaying(false)}
        onPlaying={() => buffer(false)}
        onCanPlay={() => buffer(false)}
        onWaiting={() => buffer(true)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration))
            length(e.currentTarget.duration);
        }}
        onEnded={() => jump(1, true)}
        onError={() => {
          buffer(false);
          if(audio.current?.getAttribute("src")?.endsWith("/opus")){
            audio.current.src=current.source;start();return;
          }
          if (audio.current?.getAttribute("src"))
            say("Không thể phát bản thu. Hãy thử lại.");
        }}
      />
      <footer style={ready?undefined:{display:"none"}} className={"player glass glass-surface" + (playing ? " playing" : "")}>
        <CoverLens src={img(current)} />
        <div className="playerInside">
          <div className="now">
            <button
              className="miniCover"
              aria-label="Mở trình phát"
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
              audio={audio}
              song={current}
              playing={playing}
              toggle={() => play(current)}
              visible={modal === "studio"}
              show={() => open("studio")}
              close={close}
            />
            <Icon name="Hàng chờ" click={() => open("queue")}>
              <ListMusic />
            </Icon>
            <Icon
              name={volume ? "Tắt tiếng" : "Bật tiếng"}
              click={() => sound(volume ? 0 : 0.8)}
            >
              {volume ? <Volume2 /> : <VolumeX />}
            </Icon>
            <input
              aria-label="Âm lượng"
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
      {modal === "queue" && (
        <Box label="Hàng chờ phát" close={close}>
          <div className="list queue">
            {queue.map((s) => songRow(s, queue, true))}
          </div>
        </Box>
      )}
      {modal === "quality" && (
        <Box label="Chất lượng âm thanh" close={close}>
          <div className="photoRow">
            <Headphones size={42} />
            <div>
              <h3>{current.title}</h3>
              <p>
                {[formatLabel(current), current.detail].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
          <label>Chất lượng phát<select value={qualityMode.economy?"opus":"original"} onChange={e=>qualityMode.change(e.target.value==="opus")}>
            <option value="original">Gốc</option><option value="opus">Tiết kiệm dữ liệu · Opus</option>
          </select></label>
          <p className="muted">{qualityMode.url(current)===current.source?"Phát bản gốc":"Phát Opus"}. AURA dùng bản gốc nếu chưa có Opus hoặc thiết bị chưa hỗ trợ.</p>
          {current.published>0&&<><button className="btn soft" onClick={()=>{select(current);if(!needProfile())open("playlist")}}>Thêm vào danh sách</button>
          <button className="btn soft" disabled={pwa.saving} onClick={()=>{close();void pwa.save([current])}}>Tải về máy</button></>}
        </Box>
      )}
      {modal === "player" && (
        <Box label="Đang phát" close={close} variant="listening">
          <div aria-hidden="true" className="coverGlow"><img src={img(current)} alt="" /></div>
          <img key={"art-" + current.id} className="bigArt" src={img(current)} alt="" />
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
              Hàng chờ
            </button>
            <button className="btn soft" onClick={() => open("studio")}>
              EQ
            </button>
            <Icon name="Chia sẻ" click={() => sharing("song/" + current.id)}>
              <Share2 />
            </Icon>
          </div>
          <div className="group playerVolume">
            <Icon name={volume ? "Tắt tiếng" : "Bật tiếng"} click={() => sound(volume ? 0 : 0.8)}>
              {volume ? <Volume2 /> : <VolumeX />}
            </Icon>
            <input type="range" min={0} max={1} step={.01} aria-label="Âm lượng" value={volume}
              style={{ "--pos": volume * 100 + "%" } as any} onChange={(e) => sound(+e.target.value)} />
          </div>
        </Box>
      )}
  </>);
}
