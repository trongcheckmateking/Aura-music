"use client";
import {useState} from "react";
import {ImportList} from "./import-list";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { FileInput, AudioLines, CloudUpload, Heart, UserRound, LogOut, SlidersHorizontal, Layers, ShieldCheck, CircleUserRound, Pencil, Flag, Settings2, Gauge } from "lucide-react";
import { originals } from "@/lib/music";
import { Playlists } from "@/app/library";
import { LocalTracks, InstallLink, OfflinePanel } from "@/app/pwa";
import { Portrait } from "./shared";

export function AccountPage({view}:HomeProps){
  const t=useText();
  const { open, liked, personal } = view.navigation;
  const { current, queue, playing, play } = view.player;
  const { account, loaded, me, likes, needProfile, upload } = view.account;

  const { songRow } = view.tracks;

  const pwa = view.pwa;
  const [importing,showImport]=useState(false);
  const [revision,refresh]=useState(0);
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
                  <div className="kicker">{t("CÁ NHÂN")}</div>
                  <h1 id="personal-title">
                    {me?.name || (!loaded ? t("Đang tải…") : account.authenticated ? t("Hồ sơ của bạn") : t("Chế độ khách"))}
                  </h1>
                  {loaded && (
                    <p>{me ? "@" + me.handle : account.authenticated
                      ? t("Hoàn tất hồ sơ để đăng nhạc.")
                      : t("Đăng nhập để đăng nhạc và đồng bộ thư viện.")}</p>
                  )}
                </div>
              </div>
              <div className="personalActions">
                <button className="btn mint" onClick={upload} disabled={!loaded}>
                  <CloudUpload /> {t("Đăng nhạc")}
                </button>
                {me && <button className="btn soft" onClick={() => open("profile")}>
                  <Pencil /> {t("Sửa hồ sơ")}
                </button>}
              </div>
            </div>
            <div className="personalLinks">
              <button className="openSettings" onClick={()=>open("settings")}><Settings2 />{t("Cài đặt")}</button>
              <InstallLink pwa={pwa} show={()=>open("install")}/>
              {me ? (
                <a href={"/nghe-si/" + me.handle}><CircleUserRound />{t("Trang công khai")}</a>
              ) : (
                <button onClick={() => needProfile("personal")} disabled={!loaded}>
                  <CircleUserRound />{account.authenticated ? t("Hoàn tất hồ sơ") : t("Tạo trang cá nhân")}
                </button>
              )}
              <a href="/thu-vien"><Heart />{t("Bài hát yêu thích")} <span>{likes.length}</span></a>
              <button onClick={() => open("studio")}><SlidersHorizontal />{t("Bộ chỉnh âm")}</button>
              <button onClick={() => open("material")}><Layers />{t("Kính và chuyển động")}</button>
              {me && (
                <>
                  <a href="/thong-ke"><AudioLines/>{t("Thống kê nghệ sĩ")}</a>
                  <a href="/tai-khoan"><ShieldCheck />{t("Quyền riêng tư và nhạc đã gửi")}</a>
                  {account.moderator && <a href="/kiem-duyet"><Flag />{t("Bảng kiểm duyệt")}</a>}
                </>
              )}
              {account.admin && <a href="/quan-tri"><Gauge/>{t("Quản trị dung lượng")}</a>}
              {account.authenticated && (
                <a href="/signout-with-chatgpt?return_to=%2F" target="_top"><LogOut />{t("Đăng xuất")}</a>
              )}
            </div>
          </section>
        )}
        {liked&&<div className="importEntry">
          <button className="btn soft" onClick={()=>showImport(true)}><FileInput/>{t("Nhập danh sách")}</button>
          {importing&&<ImportList play={play} member={!!me} close={()=>showImport(false)}
            saved={()=>{refresh(v=>v+1);view.navigation.say(t("Đã lưu danh sách."))}}/>}
        </div>}
        {liked && me && <Playlists key={revision} play={play} save={pwa.save}/>}
        {liked && <LocalTracks pwa={pwa} play={play}/>}
        {liked && <OfflinePanel pwa={pwa} playing={playing && queue===originals}
          play={()=>play(queue===originals ? current : originals[0], originals)}>
          {pwa.downloaded && originals.map(s=>songRow(s,originals,true))}
        </OfflinePanel>}
        {liked && !me && <aside className="guestNote">
          <div><strong>{t("Thư viện trên thiết bị này")}</strong><br />{t("Bài yêu thích không đồng bộ sang thiết bị khác khi dùng chế độ khách.")}</div>
          <button className="btn soft" onClick={() => needProfile("library")}>{t("Dùng tài khoản")}</button>
        </aside>}
  </>);
}
