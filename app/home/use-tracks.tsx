"use client";
import {useText} from "@/app/preferences";

import type { Navigation } from "./use-navigation";
import type { Player } from "./use-player";
import type { Member } from "./use-account";
import { go } from "@/lib/routes";
import { Share2, Trash2, Flag } from "lucide-react";
import { originals, type Song } from "@/lib/music";
import { call, seconds } from "@/lib/client";
import { img, Icon, Mark } from "./shared";

export function useTracks(nav:Navigation,member:Member,player:Player) {
  const t=useText();
  const {open,select,close,say,sharing,openArtist,selected,isSong,refresh,setError}=nav;
  const {me,heart,setAccount,needProfile}=member;
  const {current,playing,play,playIcon,audio,lineup,now,length,setReady}=player;
  const songRow = (s: Song, list: Song[], queueMode = false) => (
    <div
      className={"songRow " + (current.id === s.id && playing ? "on" : "")}
      key={s.id}
    >
      <button
        className="thumb"
        onClick={() => play(s, list)}
        aria-label={(current.id === s.id && playing ? t("Tạm dừng")+" " : t("Phát")+" ") + s.title}
      >
        <img src={img(s)} alt="" loading="lazy" decoding="async" />
        <span>{playIcon(s)}</span>
      </button>
      <div className="songText">
        <button onClick={() => play(s, list)} className="songTitle">
          {s.title}
        </button>
        <button className="sub" onClick={() => openArtist(s)}>
          {s.name}
        </button>
      </div>
      {!queueMode && <span className="muted genre">{t(s.genre)}</span>}
      <Mark s={s} />
      <small>{seconds(s.duration)}</small>
      {heart(s)}
      {!queueMode && (
        <Icon name={t("Chia sẻ")} click={() => sharing("song/" + s.id)}>
          <Share2 />
        </Icon>
      )}
      {!queueMode && me?.handle === s.handle ? (
        <Icon
          name={t("Xóa bài hát")}
          click={() => {
            select(s);
            open("remove");
          }}
        >
          <Trash2 />
        </Icon>
      ) : !queueMode && s.published > 0 ? (
        <Icon
          name={t("Báo cáo")}
          click={() => {
            if (!needProfile()) {
              select(s);
              open("report");
            }
          }}
        >
          <Flag />
        </Icon>
      ) : null}
    </div>
  );
  async function remove() {
    try {
      await call("upload/" + selected.id, "DELETE");
      if (selected.id === current.id) {
        audio.current?.pause();
        audio.current?.removeAttribute("src");
        setReady(false);now(originals[0]);
        lineup(originals);
        length(originals[0].duration);
      } else lineup((s) => s.filter((t) => t.id !== selected.id));
      setAccount((a) => ({
        ...a,
        likes: a.likes.filter((id) => id !== selected.id),
      }));
      close();
      say(t("Đã xóa bài hát"));
      if (isSong) go("@" + me?.handle);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return { songRow, remove };
}
export type Tracks = ReturnType<typeof useTracks>;
