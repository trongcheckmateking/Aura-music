"use client";

import type {HomeProps} from "./use-aura";
import { Share2, Trash2, Flag } from "lucide-react";
import { formatLabel } from "@/lib/music";
import { seconds } from "@/lib/client";
import { img, Icon } from "./shared";

export function TrackPage({view}:HomeProps){
  const { open, select, openArtist, sharing } = view.navigation;
  const { current, playing, play, playIcon } = view.player;
  const { me, needProfile, heart } = view.account;
  const { result } = view.catalog;

  const pwa = view.pwa;
  return (<>
        {result && (
          <section className="trackPage">
            <img alt="" src={img(result)} />
            <div>
              <div className="kicker">ĐĨA ĐƠN</div>
              <h1>{result.title}</h1>
              {result.credit && <p>Ghi công: {result.credit}{result.licenseUrl && <> · <a href={result.licenseUrl} target="_blank" rel="noopener noreferrer">Nguồn và giấy phép</a></>}</p>}
              <button className="artistLink" onClick={() => openArtist(result)}>
                {result.name}
              </button>
              <p>
                {[
                  result.genre,
                  seconds(result.duration),
                  formatLabel(result),
                  result.detail,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <div className="group">
                <button
                  className="btn mint"
                  onClick={() => play(result, [result])}
                >
                  {playIcon(result)}
                  {playing && current.id === result.id
                    ? "Tạm dừng"
                    : "Phát ngay"}
                </button>
                {heart(result)}
                {result.published>0&&<a className="btn soft compact" href={"/ban-quyen?track="+encodeURIComponent(result.id)}>Báo cáo bản quyền</a>}
                {result.published>0&&<><button className="btn soft compact" onClick={()=>{if(!needProfile()){select(result);open("playlist")}}}>Thêm vào danh sách</button>
                <button className="btn soft compact" disabled={pwa.saving} onClick={()=>pwa.save([result])}>Tải về</button></>}
                <Icon name="Chia sẻ" click={() => sharing("song/" + result.id)}>
                  <Share2 />
                </Icon>
                {me?.handle === result.handle ? (
                  <Icon
                    name="Xóa bài hát"
                    click={() => {
                      select(result);
                      open("remove");
                    }}
                  >
                    <Trash2 />
                  </Icon>
                ) : result.published ? (
                  <Icon
                    name="Báo cáo"
                    click={() => {
                      if (!needProfile()) {
                        select(result);
                        open("report");
                      }
                    }}
                  >
                    <Flag />
                  </Icon>
                ) : null}
              </div>
            </div>
          </section>
        )}
  </>);
}
