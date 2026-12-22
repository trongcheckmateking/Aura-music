"use client";
import {useText,useLook} from "@/app/preferences";
import {ACCOUNT_BYTES,prettyBytes,type Quota} from "@/lib/capacity";
import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  AudioLines,
  Camera,
  Check,
  ImagePlus,
  LoaderCircle,
  CloudUpload,
  X,
  UserRound,
  FileAudio2,
} from "lucide-react";
import { type Profile, genres, moods } from "@/lib/music";
import { bounceLevel, playerOrigin } from "./material";
import { UPLOAD_TERMS_VERSION } from "@/lib/policy";
import { call, inspect, imageFile, seconds, uploadSong } from "@/lib/client";

export const signIn = "/api/auth/login";
export function Box({
  children,
  close,
  label,
  block = false,
  variant,
  tools,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
  block?: boolean;
  variant?: string;
  tools?: ReactNode;
}) {
  const t=useText();
  const ref = useRef<HTMLDialogElement>(null);
  const transition = useRef<Animation | null>(null);
  const dismissing = useRef(false);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const origin = variant === "listening" && playerOrigin(d);
    if (origin) {
      const amount=bounceLevel();
      transition.current = d.animate([
        {transform:origin,opacity:.3,easing:"cubic-bezier(.21,.69,.22,1)"},
        {transform:"translate3d(0,"+(-4*amount)+"px,0) scale("+(1+.028*amount)+")",opacity:1,offset:.54,easing:"ease-in-out"},
        {transform:"translate3d(0,"+(1.5*amount)+"px,0) scale("+(1-.012*amount)+")",opacity:1,offset:.75,easing:"ease-in-out"},
        {transform:"none",opacity:1}
      ], {duration:510});
    }
    return () => {
      transition.current?.cancel();
      d.close();
    };
  }, [variant]);

  function dismiss() {
    const d = ref.current;
    if (!d || dismissing.current || block) return;
    if (variant !== "listening") return close();
    const current = getComputedStyle(d).transform;
    transition.current?.cancel();
    const origin = playerOrigin(d);
    if (!origin) return close();
    dismissing.current = true;
    const animation = d.animate([
      {transform:current,opacity:1}, {transform:origin,opacity:.12}
    ], {duration:240, easing:"cubic-bezier(.42,.04,.71,1)",fill:"forwards"});
    animation.onfinish = () => { if (ref.current === d) close(); };
    transition.current = animation;
  }
  return (
    <dialog
      ref={ref}
      className={["glass", "glass-surface", variant].filter(Boolean).join(" ")}
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClick={(e) => {
        if (e.target === ref.current) dismiss();
      }}
      aria-label={label}
    >
      <section className="dialogInner">
        <div className="between">
          <h2>{label}</h2>
          {tools}
          <button
            className="icon"
            onClick={dismiss}
            disabled={block}
            aria-label={t("Đóng")}
          >
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function ProfileBox({
  me,
  auth,
  mediaStorage,
  done,
  close,
}: {
  me: Profile | null;
  auth: boolean;
  mediaStorage: boolean;
  done: (p: Profile) => void;
  close: () => void;
}) {
  const t=useText();
  const [name, setName] = useState(me?.name || ""),
    [handle, setHandle] = useState(me?.handle || ""),
    [bio, setBio] = useState(me?.bio || ""),
    [pic, setPic] = useState<Blob | null>(null),
    [busy, setBusy] = useState(false),
    [error, err] = useState("");
  const photo = usePreview(pic);
  if (!auth)
    return (
      <Box close={close} label={t("Tham gia AURA")}>
        <div className="authHero">
          <AudioLines size={44} />
          <h3>{t("Tạo trang âm nhạc của riêng bạn")}</h3>
          <p>
            {mediaStorage?t("Đăng nhập để tạo hồ sơ, đăng nhạc và đồng bộ thư viện với điện thoại."):t("Đồng bộ thư viện giữa web và điện thoại.")}
          </p>
        </div>
        <a className="btn mint wide" href={signIn} target="_top">
          <UserRound />
          {t("Đăng ký hoặc đăng nhập")}
        </a>
      </Box>
    );
  return (
    <Box
      close={close}
      label={me ? t("Chỉnh sửa hồ sơ") : t("Đăng ký AURA")}
      block={busy}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          err("");
          try {
            const p = await call<Profile>("profile", me ? "PATCH" : "POST", {
              name,
              handle,
              bio,
            });
            if (mediaStorage && pic) {
              try {
                p.avatar = (await call("avatar", "PUT", pic)).avatar;
              } catch {
                alert(
                  t("Đã lưu hồ sơ. Bạn có thể cập nhật ảnh lại ở mục chỉnh sửa."),
                );
              }
            }
            done(p);
          } catch (ex) {
            err((ex as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {mediaStorage && <div className="photoRow">
          <label className="pick round">
            {photo || me?.avatar ? (
              <img src={photo || me?.avatar || ""} alt={t("Ảnh đại diện")} />
            ) : (
              <Camera />
            )}
            <input
              type="file"
              aria-label={t("Chọn ảnh đại diện")}
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                if (e.target.files?.[0])
                  try {
                    setPic(await imageFile(e.target.files[0]));
                    err("");
                  } catch (x) {
                    err((x as Error).message);
                  }
              }}
            />
          </label>
          <div>
            <b>{t("Ảnh đại diện")}</b>
            <p className="muted">{t("JPG, PNG hoặc WebP · Tối đa 12 MB")}</p>
          </div>
        </div>}
        <label>
          {t("Tên hiển thị")}
          <input
            placeholder={t("Tên bạn hoặc nghệ danh")}
            required
            maxLength={48}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          {t("Tên người dùng")}
          <input
            required
            placeholder="ten_cua_ban"
            pattern="[a-z0-9_]{3,26}"
            disabled={!!me}
            minLength={3}
            maxLength={26}
            value={handle}
            onChange={(e) => setHandle(e.target.value.toLowerCase())}
          />
          <small>
            {me
              ? t("Địa chỉ cố định của bạn")
              : t("3–26 ký tự, chữ thường không dấu, số và dấu _")}{" "}
            · @{handle || "ten_cua_ban"}
          </small>
        </label>
        <label>
          {t("Tiểu sử")}
          <textarea
            maxLength={400}
            rows={3}
            placeholder={t("Chia sẻ đôi điều về bạn và âm nhạc…")}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </label>
        {error && <div role="alert">{error}</div>}
        <button className="btn mint wide" disabled={busy}>
          {busy ? <LoaderCircle className="spin" /> : <Check />}
          {me ? t("Lưu thay đổi") : t("Tạo trang cá nhân")}
        </button>
      </form>
    </Box>
  );
}
function usePreview(pic: Blob | null) {
  const [src, set] = useState("");
  useEffect(() => {
    if (!pic) {
      set("");
      return;
    }
    const url = URL.createObjectURL(pic);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [pic]);
  return src;
}
export function UploadBox({
  me,
  done,
  close,
}: {
  me: Profile;
  done: (s: {id:string; status:"pending"}) => void;
  close: () => void;
}) {
  const {t,look}=useLook();
  const [quota,setQuota]=useState<Quota>();
  function refreshQuota(){
    void call<Quota>("quota").then(setQuota).catch(()=>setQuota(undefined));
  }
  useEffect(refreshQuota,[]);
  const [file, setFile] = useState<File | null>(null),
    [meta, setMeta] = useState<{ duration: number; format: string } | null>(
      null,
    ),
    [title, setTitle] = useState(""),
    [pic, setPic] = useState<Blob | null>(null),
    [album,setAlbum]=useState(""),
    [mood,setMood]=useState("Khác"),
    [genre, setGenre] = useState(genres[0]),
    [pct, progress] = useState(-1),
    [error, err] = useState(""),
    [checked, setChecked] = useState(false),
    [basis, setBasis] = useState(""),
    [credit, setCredit] = useState(""),
    [licenseUrl, setLicenseUrl] = useState(""),
    [converting, convert] = useState(false);
  const locked = pct >= 0,
    controller = useRef<AbortController | null>(null),
    photo = usePreview(pic),
    seq = useRef(0);
  async function choose(f: File) {
    if (locked) return;
    const n = ++seq.current;
    setFile(f);
    setMeta(null);
    err("");
    setChecked(false);
    try {
      const m = await inspect(f);
      if (n === seq.current) {
        setMeta(m);
        setTitle(f.name.replace(/\.[^.]*$/, "").slice(0, 120));
      }
    } catch (e) {
      if (n === seq.current) {
        setFile(null);
        err((e as Error).message);
      }
    }
  }
  return (
    <Box close={close} label={t("Đăng nhạc")} block={locked}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!file || !checked || !meta || !basis || locked) return;
          const c = new AbortController();
          controller.current = c;
          err("");
          progress(0);
          try {
            const track = await uploadSong(
              file,
              pic,
              { owner:me.handle,title, genre, mood, ...(album.trim()?{album:album.trim()}:{}), rights: checked, terms: UPLOAD_TERMS_VERSION, basis, credit, licenseUrl, ...meta },
              progress,
              c.signal,
            );
            done(track);
          } catch (e) {
            refreshQuota();
            err(c.signal.aborted ? t("Đã tạm dừng. Chọn lại cùng tệp và thông tin để tiếp tục.") : (e as Error).message);
            progress(-1);
          }
        }}
      >
        <p className="muted">
          {t("Phát hành dưới tên")} <b>{me.name}</b>{t(". AURA giữ nguyên chất lượng file gốc.")}
        </p>
        {quota&&<div className="uploadQuota">
          <b>{t("Kho nhạc của bạn")} · {prettyBytes(quota.used,look.language)} / 300 MB</b>
          <progress aria-label={t("Dung lượng nhạc gốc")} value={Math.min(quota.used,ACCOUNT_BYTES)} max={ACCOUNT_BYTES}/>
          <small>{t("Còn trống")} {prettyBytes(quota.remaining,look.language)} · {t("Bản nháp")} {quota.drafts}</small>
          {quota.paused&&<p role="status">{t("Đang ngưng nhận bài mới. Bản nháp đã giữ chỗ vẫn có thể tiếp tục.")}</p>}
          {!quota.paused && file && quota.remaining<file.size&&<p role="status">{t("Không đủ chỗ cho bài mới. Nếu đây là bản nháp, hãy chọn lại đúng tệp và thông tin.")}</p>}
        </div>}
        <label
          className="drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files[0]) choose(e.dataTransfer.files[0]);
          }}
        >
          {file ? <FileAudio2 size={32} /> : <CloudUpload size={32} />}
          <b>{file ? file.name : t("Chọn hoặc kéo thả file nhạc")}</b>
          <small>
            {meta && file
              ? [
                  meta.format,
                  seconds(meta.duration),
                  prettyBytes(file.size,look.language),
                  t("Chọn lại"),
                ].join(" · ")
              : file
                ? t("Đang kiểm tra…")
                : t("FLAC, WAV PCM, MP3 · Tối đa 300 MB")}
          </small>
          <input
            type="file"
            aria-label={t("Tệp âm thanh")}
            disabled={locked}
            accept=".flac,.wav,.mp3"
            onChange={(e) => {
              if (e.target.files?.[0]) choose(e.target.files[0]);
              e.target.value = "";
            }}
          />
        </label>
        <div className="formGrid">
          <label className="pick artPick">
            {photo ? (
              <img src={photo} alt={t("Ảnh bìa")} />
            ) : (
              <>
                <ImagePlus />
                <small>{t("Ảnh bìa")}</small>
              </>
            )}
            <input
              type="file"
              aria-label={t("Chọn ảnh bìa")}
              accept="image/png,image/jpeg,image/webp"
              disabled={locked || converting}
              onChange={async (e) => {
                const img = e.target.files?.[0];
                if (!img) return;
                convert(true);
                try {
                  setPic(await imageFile(img));
                  err("");
                } catch (x) {
                  err((x as Error).message);
                } finally {
                  convert(false);
                }
              }}
            />
          </label>
          <div>
            <label>
              {t("Tên bài hát")}
              <input
                required
                disabled={locked}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t("Nhập tên bài hát")}
              />
            </label>
            <label>
              {t("Thể loại")}
              <select
                disabled={locked}
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
              >
                {genres.map((g) => (
                  <option key={g} value={g}>{t(g)}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <label>{t("Tên album (tùy chọn)")}
          <input value={album} disabled={locked} maxLength={100}
            placeholder={t("Để trống nếu là đĩa đơn")} onChange={e=>setAlbum(e.target.value)}/>
        </label>
        <label>{t("Tâm trạng")}<select disabled={locked} value={mood} onChange={e=>setMood(e.target.value)}>
          {moods.map(m=><option key={m} value={m}>{t(m)}</option>)}</select></label>
        <p className="muted">{t("Tải gián đoạn? Chọn lại cùng tệp và thông tin trong 24 giờ để gửi tiếp trên máy này.")}</p>
        <label>{t("Nguồn quyền phát")}
          <select required value={basis} disabled={locked} onChange={e=>setBasis(e.target.value)}>
            <option value="">{t("Chọn nguồn quyền phát")}</option>
            <option value="original">{t("Tôi nắm quyền với tác phẩm và bản ghi")}</option>
            <option value="permission">{t("Tôi được chủ quyền cho phép phát trực tuyến")}</option>
            <option value="open">{t("Giấy phép mở cho phép hình thức phát này")}</option>
          </select>
        </label>
        {basis && <label>{t("Ghi công tác giả / nghệ sĩ")}
          <input value={credit} onChange={e=>setCredit(e.target.value)} maxLength={240} required={basis==="open"} disabled={locked}/>
        </label>}
        {basis==="open" && <label>{t("Link HTTPS đến giấy phép hoặc trang nguồn")}
          <input type="url" value={licenseUrl} onChange={e=>setLicenseUrl(e.target.value)} maxLength={500} required disabled={locked}/>
        </label>}
        <label className="confirm">
          <input
            type="checkbox"
            required
            disabled={locked}
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          <span>{t("Tôi có quyền đăng và cho phép phát trực tuyến tác phẩm, bản ghi và ảnh bìa này. Tôi đồng ý với")} <a href="/dieu-khoan" target="_blank" rel="noopener">{t("điều khoản đăng nhạc")}</a>{t(". Bài chỉ công khai sau khi được duyệt.")}</span>
        </label>
        {error && <div role="alert">{error}</div>}
        {locked ? (
          <>
            <progress max={100} value={pct} />
            <div className="between">
              <span>
                {pct >= 96 ? t("Đang gửi duyệt…") : t("Đang tải lên ·")+" " + pct + "%"}
              </span>
              {pct < 96 && (
                <button
                  type="button"
                  className="btn soft"
                  onClick={() => controller.current?.abort()}
                >
                  {t("Tạm dừng")}
                </button>
              )}
            </div>
          </>
        ) : (
          <button
            className="btn mint wide"
            disabled={!meta || !title.trim() || !checked || !basis || converting}
          >
            <CloudUpload />
            {t("Gửi bài để duyệt")}
          </button>
        )}
      </form>
    </Box>
  );
}
