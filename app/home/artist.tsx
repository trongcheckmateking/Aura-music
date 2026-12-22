"use client";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { go } from "@/lib/routes";
import { CloudUpload, Share2, Pencil } from "lucide-react";
import { originals, type Account } from "@/lib/music";
import { call } from "@/lib/client";
import { Follow } from "@/app/library";
import { Icon, Portrait } from "./shared";

export function ArtistPage({view}:HomeProps){
  const t=useText();
  const { open, setError, say, setReportedArtist, artist, refresh, sharing } = view.navigation;
  const { current, now, lineup, length, audio, play, setReady, playIcon } = view.player;
  const { setAccount, me, needProfile, upload } = view.account;
  const { person, all } = view.catalog;

  return (<>
        {artist && person && (
          <section className="profileHero">
            <Portrait person={person} />
            <div>
              <div className="kicker">{t("TRANG CÁ NHÂN")}</div>
              <h1>{person.name}</h1>
              <p>@{person.handle}</p>
              {person.bio && <p className="bio">{person.bio}</p>}
              <div className="group">
                {person.handle === me?.handle ? (
                  <>
                    {view.account.account.mediaStorage!==false && <button className="btn mint" onClick={upload}>
                      <CloudUpload />
                      {t("Đăng nhạc")}
                    </button>}
                    <button
                      className="btn soft"
                      onClick={() => open("profile")}
                    >
                      <Pencil />
                      {t("Sửa hồ sơ")}
                    </button>
                  </>
                ) : all.length ? (
                  <button
                    className="btn mint"
                    onClick={() => play(all[0], all)}
                  >
                    {playIcon(all[0])} {t("Phát nhạc")}
                  </button>
                ) : null}
                {person.handle !== me?.handle && !originals.some((s) => s.handle === person.handle) && (
                  <>
                    <Follow person={person} need={needProfile}/>
                    <button className="btn soft" onClick={() => {
                      if (needProfile()) return;
                      setReportedArtist(person);
                      setError("");
                      open("report-artist");
                    }}>{t("Báo cáo nghệ sĩ")}</button>
                    <button className="btn soft" onClick={async () => {
                      if (needProfile()) return;
                      try {
                        await call("block/" + person.handle, "PUT");
                        setAccount(await call<Account>("me"));
                        if (current.handle === person.handle) {
                          audio.current?.pause();
                          audio.current?.removeAttribute("src");
                          setReady(false);now(originals[0]); length(originals[0].duration); lineup(originals);
                        }
                        else lineup((items) => items.filter((item) => item.handle !== person.handle));
                        go("home");
                        refresh();
                        say(t("Đã chặn nghệ sĩ."));
                      } catch (error) { say((error as Error).message); }
                    }}>{t("Chặn nghệ sĩ")}</button>
                  </>
                )}
                <Icon
                  name={t("Chia sẻ trang")}
                  click={() => sharing("@" + person.handle)}
                >
                  <Share2 />
                </Icon>
              </div>
            </div>
          </section>
        )}
  </>);
}
