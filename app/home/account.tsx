"use client";

import type {HomeProps} from "./use-aura";
import { AudioLines, CloudUpload, Heart, UserRound, LogOut, SlidersHorizontal, Layers, ShieldCheck, CircleUserRound, Pencil, Flag } from "lucide-react";
import { originals } from "@/lib/music";
import { Playlists } from "@/app/library";
import { LocalTracks, InstallLink, OfflinePanel } from "@/app/pwa";
import { Portrait } from "./shared";

export function AccountPage({view}:HomeProps){
  const { open, liked, personal } = view.navigation;
  const { current, queue, playing, play } = view.player;
  const { account, loaded, me, likes, needProfile, upload } = view.account;

  const { songRow } = view.tracks;

  const pwa = view.pwa;
  return (<>
        {personal && (
          <section className="personalPage" aria-labelledby="personal-title">
            <div className="personalBanner">
              <div className="personalArt" aria-hidden="true" />
              <div className="identity">
                <div className="identityPhoto">
                  {me ? <Portrait person={me} /> : <UserRound aria-hidden="true" />}
                </div>
                <div>
                  <div className="kicker">CÁ NHÂN</div>
                  <h1 id="personal-title">
                    {me?.name || (!loaded ? "Đang tải…" : account.authenticated ? "Hồ sơ của bạn" : "Chế độ khách")}
                  </h1>
                  {loaded && (
                    <p>{me ? "@" + me.handle : account.authenticated
                      ? "Hoàn tất hồ sơ để đăng nhạc."
                      : "Đăng nhập để đăng nhạc và đồng bộ thư viện."}</p>
                  )}
                </div>
              </div>
              <div className="personalActions">
                <button className="btn mint" onClick={upload} disabled={!loaded}>
                  <CloudUpload /> Đăng nhạc
                </button>
                {me && <button className="btn soft" onClick={() => open("profile")}>
                  <Pencil /> Sửa hồ sơ
                </button>}
              </div>
            </div>
            <div className="personalLinks">
              <InstallLink pwa={pwa} show={()=>open("install")}/>
              {me ? (
                <a href={"/nghe-si/" + me.handle}><CircleUserRound />Trang công khai</a>
              ) : (
                <button onClick={() => needProfile("personal")} disabled={!loaded}>
                  <CircleUserRound />{account.authenticated ? "Hoàn tất hồ sơ" : "Tạo trang cá nhân"}
                </button>
              )}
              <a href="/thu-vien"><Heart />Bài hát yêu thích <span>{likes.length}</span></a>
              <button onClick={() => open("studio")}><SlidersHorizontal />Bộ chỉnh âm</button>
              <button onClick={() => open("material")}><Layers />Kính và chuyển động</button>
              {me && (
                <>
                  <a href="/thong-ke"><AudioLines/>Thống kê nghệ sĩ</a>
                  <a href="/tai-khoan"><ShieldCheck />Quyền riêng tư và nhạc đã gửi</a>
                  {account.moderator && <a href="/kiem-duyet"><Flag />Bảng kiểm duyệt</a>}
                </>
              )}
              {account.authenticated && (
                <a href="/signout-with-chatgpt?return_to=%2F" target="_top"><LogOut />Đăng xuất</a>
              )}
            </div>
          </section>
        )}
        {liked && me && <Playlists play={play} save={pwa.save}/>}
        {liked && <LocalTracks pwa={pwa} play={play}/>}
        {liked && <OfflinePanel pwa={pwa} playing={playing && queue===originals}
          play={()=>play(queue===originals ? current : originals[0], originals)}>
          {pwa.downloaded && originals.map(s=>songRow(s,originals,true))}
        </OfflinePanel>}
        {liked && !me && <aside className="guestNote">
          <div><strong>Thư viện trên thiết bị này</strong><br />Bài yêu thích không đồng bộ sang thiết bị khác khi dùng chế độ khách.</div>
          <button className="btn soft" onClick={() => needProfile("library")}>Dùng tài khoản</button>
        </aside>}
  </>);
}
