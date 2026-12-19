"use client";

import type {HomeProps} from "./use-aura";
import { Music2, LoaderCircle } from "lucide-react";

export function Results({view}:HomeProps){
  const { route, isHome, artist, isSong, isSearch, liked, personal, refresh } = view.navigation;
  const { current, playing, play, playIcon } = view.player;
  const { feed, busy, feedErr, person, more, all } = view.catalog;
  const { songRow } = view.tracks;
  return (<>
        {!personal && !isHome && !isSong && (
          <>
            <div className="between sectionTitle">
              <h2>
                {isSearch
                  ? "Kết quả cho “" + route.slice(7) + "”"
                  : artist
                    ? "Bài hát đã đăng"
                    : liked
                      ? "Bài hát yêu thích"
                      : "Tất cả bài hát"}
              </h2>
              {all.length > 0 && (
                <button
                  className="btn mint compact"
                  onClick={() => play(all[0], all)}
                >
                  {playIcon(all[0])}
                  {playing && current.id === all[0].id
                    ? "Tạm dừng"
                    : "Phát tất cả"}
                </button>
              )}
            </div>
            <div className="list">{all.map((s) => songRow(s, all))}</div>
            {feed.more && (
              <button className="btn soft load" disabled={busy} onClick={more}>
                Xem thêm
              </button>
            )}
          </>
        )}
        {!personal && feedErr && (
          <div className="empty" role="alert">
            {feedErr}
            <button className="btn soft" onClick={refresh}>
              Thử lại
            </button>
          </div>
        )}
        {!personal &&
          !all.length &&
          !feedErr &&
          (busy ? (
            <div className="empty">
              <LoaderCircle className="spin" />
            </div>
          ) : (
            <div className="empty">
              <Music2 size={32} />
              {liked
                  ? "Bạn chưa có bài yêu thích. Nhấn trái tim ở bất kỳ bài nào để lưu."
                  : artist && person
                    ? "Trang này chưa có bản phát hành nào."
                    : isSearch
                      ? "Chưa tìm thấy bài hát. Thử tên khác hoặc tên nghệ sĩ."
                      : "Không tìm thấy trang này."}
              <a className="btn soft" href="/">Khám phá nhạc</a>
            </div>
          ))}
  </>);
}
