"use client";
import {SyncTools} from "./sync";
import {call} from "@/lib/client";
import {LibraryPage} from "./albums";
import {go} from "@/lib/routes";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { AudioLines, CloudUpload, Heart, UserRound, LogOut, SlidersHorizontal, Layers, ShieldCheck, CircleUserRound, Pencil, Flag, Settings2, Gauge } from "lucide-react";
import { InstallLink } from "@/app/pwa";
import { Portrait } from "./shared";

export function AccountPage({view}:HomeProps){
  const t=useText();
  const { open, liked, personal } = view.navigation;
  const { account, loaded, me, likes, needProfile, upload } = view.account;

  const pwa=view.pwa;
  const personalServer=account.mediaStorage===false;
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
                    <p>{me ? "@" + me.handle : personalServer
                      ? t("Đồng bộ thư viện giữa web và điện thoại.") : account.authenticated
                      ? t("Hoàn tất hồ sơ để đăng nhạc.")
                      : t("Đăng nhập để đăng nhạc và đồng bộ thư viện.")}</p>
                  )}
                </div>
              </div>
              <div className="personalActions">
                {personalServer ? !me && <button className="btn mint" onClick={()=>needProfile("personal")} disabled={!loaded}>
                  <UserRound />{account.authenticated?t("Hoàn tất hồ sơ"):t("Đăng ký hoặc đăng nhập")}
                </button> : loaded && <button className="btn mint" onClick={upload}>
                  <CloudUpload /> {t("Đăng nhạc")}
                </button>}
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
              ) : !personalServer && (
                <button onClick={() => needProfile("personal")} disabled={!loaded}>
                  <CircleUserRound />{account.authenticated ? t("Hoàn tất hồ sơ") : t("Tạo trang cá nhân")}
                </button>
              )}
              <button onClick={()=>{view.navigation.setLibraryTab("likes");go("library")}}><Heart />{t("Bài hát yêu thích")} <span>{likes.length}</span></button>
              <button onClick={() => open("studio")}><SlidersHorizontal />{t("Bộ chỉnh âm")}</button>
              <button onClick={() => open("material")}><Layers />{t("Kính và chuyển động")}</button>
              {me && (
                <>
                  <SyncTools view={view}/>
                  {!personalServer && <a href="/thong-ke"><AudioLines/>{t("Thống kê nghệ sĩ")}</a>}
                  <a href="/tai-khoan"><ShieldCheck />{personalServer?t("Tài khoản"):t("Quyền riêng tư và nhạc đã gửi")}</a>
                  {account.moderator && <a href="/kiem-duyet"><Flag />{t("Bảng kiểm duyệt")}</a>}
                </>
              )}
              {account.admin && <a href="/quan-tri"><Gauge/>{t("Quản trị dung lượng")}</a>}
              {account.authenticated && (
                <button onClick={()=>call("auth/logout","POST").then(r=>location.assign(r.redirect))
                  .catch(e=>view.navigation.say(e.message))}><LogOut />{t("Đăng xuất")}</button>
              )}
            </div>
          </section>
        )}
        {liked&&<LibraryPage view={view}/>}
  </>);
}
