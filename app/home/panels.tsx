"use client";
import {useText} from "@/app/preferences";

import type {HomeProps} from "./use-aura";
import { go } from "@/lib/routes";
import { Link2 } from "lucide-react";
import { call } from "@/lib/client";
import { Box, UploadBox, ProfileBox } from "@/app/dialogs";
import { MaterialSettings } from "@/app/material";
import { Settings } from "@/app/settings";
import {AlbumSheet} from "./albums";
import { Playlists } from "@/app/library";
import { InstallGuide } from "@/app/pwa";
import { img } from "./shared";

export function Panels({view}:HomeProps){
  const t=useText();
  const { modal, selected, share, error, setError, notice, say, reportedArtist, liked, close, refresh } = view.navigation;
  const { current, play } = view.player;
  const { account, me, postJoin, joined } = view.account;
  const { remove } = view.tracks;
  const pwa = view.pwa;
  return (<>
      <aside className="aura-policy-links" aria-label={t("Chính sách AURA")}>
        <a href="/rieng-tu">{t("Quyền riêng tư")}</a><a href="/dieu-khoan">{t("Điều khoản")}</a><a href="/xoa-tai-khoan">{t("Xóa tài khoản AURA")}</a>
      </aside>
      {modal==="playlist" && <Playlists add={selected} close={close} play={play}/>}
      {modal==="album"&&view.navigation.album&&<AlbumSheet view={view} request={view.navigation.album}/>}
      {pwa.message && !modal && !notice && <button className="toast" onClick={()=>go("library")} role="status">{pwa.message} {t("· Thư viện")}</button>}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {modal === "profile" && (
        <ProfileBox
          me={me}
          auth={account.authenticated}
          mediaStorage={account.mediaStorage!==false}
          done={joined}
          close={() => {
            postJoin.current = "";
            try {
              localStorage.removeItem("aura:after");
            } catch {}
            close();
          }}
        />
      )}
      {modal === "upload" && me && account.mediaStorage!==false && (
        <UploadBox
          me={me}
          close={close}
          done={() => {
            close();
            go("@" + me.handle);
            refresh();
            say(t("Đã gửi bài. Bài chưa công khai và đang chờ duyệt."));
          }}
        />
      )}
      {modal === "share" && (
        <Box label={t("Chia sẻ")} close={close}>
          <input readOnly value={share} onFocus={(e) => e.target.select()} />
          <button
            className="btn mint"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(share);
                say(t("Đã sao chép liên kết"));
                close();
              } catch {
                setError(t("Chọn liên kết ở trên rồi sao chép."));
              }
            }}
          >
            <Link2 />
            {t("Sao chép liên kết")}
          </button>
          {error && <p role="alert">{error}</p>}
        </Box>
      )}
      {modal === "install" && (
        <Box label={pwa.app ? t("Ứng dụng AURA") : t("Cài ứng dụng")} close={close} variant="installGuide">
          <InstallGuide pwa={pwa}/>
        </Box>
      )}
      {modal==="settings" && <Settings close={close} cover={img(current)} title={current.title}/>}
      {modal === "material" && (
        <Box label={t("Kính và chuyển động")} close={close} variant="materialSettings">
          <MaterialSettings src={img(current)} title={current.title}/>
        </Box>
      )}
      {modal === "remove" && (
        <Box label={t("Xóa bài hát?")} close={close}>
          <p>
            “{selected.title}{t("” sẽ bị xóa khỏi AURA. Thao tác này không thể hoàn tác.")}
          </p>
          <div className="group">
            <button onClick={close} className="btn soft">
              {t("Hủy")}
            </button>
            <button onClick={remove} className="btn red">
              {t("Xóa bài hát")}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </Box>
      )}
      {modal === "report-artist" && reportedArtist && (
        <Box label={t("Báo cáo nghệ sĩ")} close={close}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            try {
              await call("report-artist/" + reportedArtist.handle, "POST", {reason: new FormData(e.currentTarget).get("reason")});
              close(); say(t("Đã ghi nhận báo cáo."));
            } catch (err) { setError((err as Error).message); }
          }}>
            <label>{t("Lý do báo cáo")} {reportedArtist.name}
              <textarea minLength={5} maxLength={500} name="reason" required rows={4} />
            </label>
            <button className="btn mint">{t("Gửi báo cáo")}</button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Box>
      )}
      {modal === "report" && (
        <Box label={t("Báo cáo bài hát")} close={close}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await call("report/" + selected.id, "POST", {
                  reason: new FormData(e.currentTarget).get("reason"),
                });
                close();
                say(t("Đã ghi nhận báo cáo."));
              } catch (x) {
                setError((x as Error).message);
              }
            }}
          >
            <label>
              {t("Lý do báo cáo “")}{selected.title}”
              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={4}
                name="reason"
                placeholder={t("Mô tả vấn đề về bản quyền hoặc nội dung…")}
              />
            </label>
            <button className="btn mint">{t("Gửi báo cáo")}</button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Box>
      )}
  </>);
}
