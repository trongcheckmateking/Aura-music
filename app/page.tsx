"use client";
import {linkFor,go,path,navigate} from "@/lib/routes";
import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  AudioLines,
  Compass,
  Library,
  Search,
  CloudUpload,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Heart,
  Volume2,
  VolumeX,
  ListMusic,
  ChevronLeft,
  ChevronRight,
  Share2,
  X,
  Music2,
  UserRound,
  LogOut,
  SlidersHorizontal,
  Layers,
  ShieldCheck,
  CircleUserRound,
  Pencil,
  Trash2,
  Flag,
  LoaderCircle,
  Headphones,
  Link2,
} from "lucide-react";
import {
  genres,moods,originals, verified, formatLabel,
  blankAccount,
  coverFor,
  type Account,
  type Profile,
  type Song,
} from "@/lib/music";
import { call, seconds, type Feed } from "@/lib/client";
import { Box, UploadBox, ProfileBox, signIn } from "./dialogs";
import { Studio, type SoundControl } from "./studio";
import { GlassEdge, MaterialSettings } from "./material";
import { usePlayback } from "./use-playback";
import {useListening} from "./use-listening";
import {Playlists,Follow} from "./library";
import { usePwa,LocalTracks, InstallGuide, InstallLink, OfflinePanel } from "./pwa";
import { ThemeToggle } from "./theme-toggle";
import { Timeline } from "./timeline";
import { CoverLens, GlassNav, LiquidInteractions, Spotlight } from "./liquid-glass";

type Modal =
  | "playlist"
  | "profile"
  | "upload"
  | "queue"
  | "share"
  | "remove"
  | "report"
  | "report-artist"
  | "install"
  | "material"
  | "studio"
  | "quality"
  | "player"
  | "sign"
  | null;

const guestKey = "aura:guest-library";
const guestLimit = 40;
const homeFeed: Feed = { songs: [], person: null, more: false };
const img = (s: Song) => coverFor(s);

function Icon({
  name,
  click,
  children,
  active = false,
  custom = "",
}: {
  name: string;
  click: () => void;
  children: ReactNode;
  active?: boolean;
  custom?: string;
}) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      className={"icon " + (active ? "active " : "") + custom}
      onClick={click}
    >
      {children}
    </button>
  );
}
function Portrait({ person }: { person: Profile }) {
  return person.avatar ? (
    <img className="avatar" alt="" src={person.avatar} />
  ) : (
    <span className="avatar avatarLetter">
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
function Mark({ s }: { s: Song }) {
  return (
    <span className="mark">
      <AudioLines size={15} />
      {formatLabel(s)}
    </span>
  );
}
export default function Home() {
  const [account, setAccount] = useState<Account>(blankAccount),
    [loaded, setLoaded] = useState(false);
  const me = account.profile;
  const pwa = usePwa();
  const [guestLikes, setGuestLikes] = useState<string[]>([]);
  const likes = me ? account.likes : guestLikes;
  const [route, setRoute] = useState("home"),
    [query, setQuery] = useState(""),
    [feed, setFeed] = useState<Feed>(homeFeed),
    [busy, setBusy] = useState(false),
    [feedErr, setFeedErr] = useState(""),
    [ready,setReady]=useState(false),
    [version, reload] = useState(0);
  const [modal, open] = useState<Modal>(null),
    [selected, select] = useState(originals[0]),
    [share, setShare] = useState(""),
    [error, setError] = useState(""),
    [notice, say] = useState(""),
    [index, setIndex] = useState(0);
  const [reportedArtist, setReportedArtist] = useState<Profile | null>(null);
  const [current, now] = useState(originals[0]),
    [queue, lineup] = useState(originals),
    [playing, setPlaying] = useState(false),
    [total, length] = useState(current.duration),
    [volume, setVolume] = useState(0.8),
    [shuffled, shuffle] = useState(false),
    [loop, repeat] = useState(0),
    [loading, buffer] = useState(false);
  const studio = useRef<SoundControl>(null);
  const audio = useRef<HTMLAudioElement>(null),
    searchRef = useRef<HTMLInputElement>(null),
    postJoin = useRef(""),
    likeBusy = useRef(new Set<string>());
  const main = feed.songs.slice(0,3);
  const featured = main[index] ?? main[0],
    isHome = route === "home",
    artist = route.startsWith("@"),
    isSong = route.startsWith("song/"),
    isSearch = route.startsWith("search/"),
    liked = route === "library",
    personal = route === "personal",
    section = liked ? "library" : personal || (me && route === "@" + me.handle) ? "personal" : "home",
    person = feed.person;
  const close = () => {
    open(null);
    setError("");
  };
  const refresh = () => reload((n) => n + 1);
  useEffect(() => {
    const sync = () => {
      const install = path() === "install";
      const p = install ? "personal" : path();
      if (location.hash || install) history.replaceState(null,"",linkFor(p)+location.search);
      setRoute(p);
      setQuery(p.startsWith("search/") ? p.slice(7) : "");
      close();
      if (install) open("install");
      if (!p.startsWith("search/")) window.scrollTo(0, 0);
    };
    sync();
    try{
      if(!document.cookie.split("; ").some(v=>v.startsWith("aura_sid=")))
        document.cookie="aura_sid="+crypto.randomUUID()+"; Path=/; Secure; SameSite=Lax";
    }catch{}
    try {
      const saved = JSON.parse(localStorage.getItem(guestKey) ?? "[]");
      if (Array.isArray(saved)) setGuestLikes([...new Set<string>(
        saved.filter((id): id is string => typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id))
      )].slice(0, guestLimit));
    } catch {}
    const events=["hashchange","popstate","aura-navigate"];
    for(const name of events) window.addEventListener(name,sync);
    document.addEventListener("click",navigate);
    const join = location.search.includes("join=1");
    if (join) history.replaceState(null, "", location.pathname + location.hash);
    call<Account>("me")
      .then((a) => {
        setAccount(a);
        if (a.profile && new URLSearchParams(location.search).has("resubmit")) {
          history.replaceState(null,"",location.pathname+location.hash);
          open("upload");
        }
        if (join && a.authenticated) {
          if (!a.profile) open("profile");
          else {
            say("Đã đăng nhập với tên " + a.profile.name);
            const next = localStorage.getItem("aura:after");
            if (next === "upload") open("upload");
            else if (next === "library") go("library");
            else if (next === "personal") go("personal");
            else if (next?.startsWith("fav/")) {
              const songID = next.slice(4);
              void call("favorite/" + songID, "PUT")
                .then(() => {
                  setAccount((a) => ({
                    ...a,
                    likes: [songID, ...a.likes.filter((i) => i !== songID)],
                  }));
                  say("Đã lưu vào thư viện");
                })
                .catch((e) => say(e.message));
            }
            localStorage.removeItem("aura:after");
          }
        }
      })
      .catch((e) => { if (navigator.onLine) say(e.message); })
      .finally(() => setLoaded(true));
    if (audio.current) audio.current.volume = 0.8;
    return () => {
      for(const name of events)window.removeEventListener(name,sync);
      document.removeEventListener("click",navigate);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => say(""), 3600);
    return () => clearTimeout(t);
  }, [notice]);
  const [genre,setGenre]=useState(""),[mood,setMood]=useState("");
  const [trending,setTrending]=useState<Song[]>([]);
  const filters=isHome || route==="all"?new URLSearchParams({genre,mood}).toString():"";
  useEffect(()=>{if(isHome)void call<Song[]>("trending").then(setTrending).catch(()=>{})},[isHome,version]);
  const libraryParams = liked
    ? me ? "liked=1" : "saved=" + encodeURIComponent(guestLikes.join(","))
    : filters;
  useEffect(() => {
    // The account and local likes already contain everything needed here.
    if (personal) {
      setBusy(false);
      setFeedErr("");
      setFeed({songs: [], person: null, more: false});
      return;
    }
    const ctl = new AbortController();
    setIndex(0);
    setBusy(true);
    setFeedErr("");
    const params = isSearch
      ? "q=" + encodeURIComponent(route.slice(7))
      : artist
        ? "artist=" + encodeURIComponent(route.slice(1))
        : isSong
          ? "song=" + encodeURIComponent(route.slice(5))
          : libraryParams;
    setFeed(isHome ? homeFeed : { songs: [], person: null, more: false });
    const wait = setTimeout(
      () => {
        call<Feed>("catalog?" + params, "GET", undefined, ctl.signal)
          .then((d) => {
            if (!ctl.signal.aborted) {
              setFeed(d);
              if(d.songs.length && !audio.current?.getAttribute("src")){
                now(d.songs[0]);lineup(d.songs);length(d.songs[0].duration);
                setReady(true);
              }
            }
          })
          .catch((e) => {
            if (!ctl.signal.aborted) setFeedErr(e.message);
          })
          .finally(() => {
            if (!ctl.signal.aborted) setBusy(false);
          });
      },
      isSearch ? 180 : 0,
    );
    return () => {
      clearTimeout(wait);
      ctl.abort();
    };
  }, [route, version, libraryParams]);
  async function more() {
    if(!feed.after) return;
    const p = encodeURIComponent(feed.after),
      hash = path();
    const params = isSearch
      ? "q=" + encodeURIComponent(route.slice(7))
      : artist
        ? "artist=" + encodeURIComponent(route.slice(1))
        : libraryParams;
    setBusy(true);
    try {
      const d = await call<Feed>("catalog?after=" + p + "&" + params);
      if (path() !== hash) return;

      setFeed((old) => ({
        ...old,
        songs: [...old.songs, ...d.songs],
        more: d.more, after:d.after,
      }));
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function needProfile(after = "") {
    if (me) return false;
    postJoin.current = after;
    try {
      localStorage.setItem("aura:after", after);
    } catch {}
    open("profile");
    return true;
  }
  const upload = () => {
    if (!needProfile("upload")) open("upload");
  };
  const joined = (profile: Profile) => {
    setAccount((old) => ({ ...old, authenticated: true, profile }));
    close();
    let dest = postJoin.current;
    postJoin.current = "";
    try {
      dest = dest || localStorage.getItem("aura:after") || "";
      localStorage.removeItem("aura:after");
    } catch {}
    say(me ? "Đã cập nhật hồ sơ" : "Chào mừng " + profile.name + " đến AURA!");
    if (dest === "upload") open("upload");
    else if (dest === "library") go("library");
    else if (dest === "personal" || (me && personal)) go("personal");
    else if (!dest || me) go("@" + profile.handle);
    if (dest?.startsWith("fav/"))
      void call("favorite/" + dest.slice(4), "PUT")
        .then(() =>
          setAccount((a) => ({ ...a, likes: [dest.slice(4), ...a.likes] })),
        )
        .catch((e) => say(e.message));
    refresh();
  };
  const openArtist = (s: Song) => {
    close();
    go("@" + s.handle);
  };
  const qualityMode=useListening(audio,current,queue,playing,loop,shuffled);
  function start() {
    const a = audio.current;
    if (!a) return;
    if (!a.src) a.src = qualityMode.url(current);
    window.auraMedia?.playbackMode();
    studio.current?.wake();
    a.play().catch((e) => {
      if (e.name !== "AbortError") {
        say("Không phát được bài này. Hãy thử lại hoặc chọn bài khác.");
        buffer(false);
      }
    });
  }
  function play(s: Song, list?: Song[], force = false) {
    const a = audio.current;
    if (!a) return;
    if (list?.length) lineup(list);
    setReady(true);
    if (current.id === s.id && a.src && !force) {
      if (a.paused) start();
      else a.pause();
      return;
    }
    now(s);
    length(s.duration);
    a.src = qualityMode.url(s);
    buffer(true);
    start();
  }
  usePlayback(audio,current,start,step=>jump(step,false,true),()=>studio.current?.wake());
  function jump(delta: number, ended = false, remote = false) {
    const a = audio.current;
    if (!a || !queue.length) return;
    if (!remote && !ended && delta < 0 && a.currentTime > 3) {
      a.currentTime = 0;
      return;
    }
    let i = queue.findIndex((s) => s.id === current.id);
    if (ended && loop === 2) {
      a.currentTime = 0;
      start();
      return;
    }
    if (ended && !shuffled && !loop && i === queue.length - 1) {
      a.currentTime = 0;
      setPlaying(false);
      return;
    }
    if (shuffled && queue.length > 1)
      i += 1 + Math.floor(Math.random() * (queue.length - 1));
    else i += delta;
    play(queue[(i + queue.length) % queue.length], undefined, true);
  }
  function sound(v: number) {
    if (audio.current) audio.current.volume = v;
    setVolume(v);
  }
  async function fav(s: Song) {
    if (!me) {
      const saved = guestLikes.includes(s.id);
      if (!saved && guestLikes.length >= guestLimit) {
        say("Thư viện trên thiết bị đã đủ 40 bài.");
        return;
      }
      const next = saved ? guestLikes.filter((id) => id !== s.id) : [s.id, ...guestLikes];
      setGuestLikes(next);
      try {
        localStorage.setItem(guestKey, JSON.stringify(next));
        say(saved ? "Đã bỏ khỏi thư viện" : "Đã lưu trên thiết bị này");
      } catch {
        say(saved ? "Đã bỏ khỏi thư viện" : "Đã lưu cho phiên nghe này");
      }
      return;
    }
    if (likeBusy.current.has(s.id)) return;
    const yes = account.likes.includes(s.id);
    likeBusy.current.add(s.id);
    try {
      await call("favorite/" + s.id, yes ? "DELETE" : "PUT");
      setAccount((a) => ({
        ...a,
        likes: yes ? a.likes.filter((id) => id !== s.id) : [s.id, ...a.likes],
      }));
      if (liked) refresh();
      say(yes ? "Đã bỏ khỏi thư viện" : "Đã lưu vào thư viện");
    } catch (e) {
      say((e as Error).message);
    } finally {
      likeBusy.current.delete(s.id);
    }
  }
  const heart = (s: Song) => {
    const on = likes.includes(s.id);
    return (
      <Icon
        name={on ? "Bỏ yêu thích" : "Lưu vào thư viện"}
        active={on}
        click={() => fav(s)}
      >
        <Heart fill={on ? "currentColor" : "none"} />
      </Icon>
    );
  };
  const sharing = (url: string) => {
    setShare(location.origin + linkFor(url));
    open("share");
  };
  const playIcon = (s: Song) =>
    playing && current.id === s.id ? (
      <Pause fill="currentColor" />
    ) : (
      <Play fill="currentColor" />
    );
  const songRow = (s: Song, list: Song[], queueMode = false) => (
    <div
      className={"songRow " + (current.id === s.id && playing ? "on" : "")}
      key={s.id}
    >
      <button
        className="thumb"
        onClick={() => play(s, list)}
        aria-label={(current.id === s.id && playing ? "Tạm dừng " : "Phát ") + s.title}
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
      {!queueMode && <span className="muted genre">{s.genre}</span>}
      <Mark s={s} />
      <small>{seconds(s.duration)}</small>
      {heart(s)}
      {!queueMode && (
        <Icon name="Chia sẻ" click={() => sharing("song/" + s.id)}>
          <Share2 />
        </Icon>
      )}
      {!queueMode && me?.handle === s.handle ? (
        <Icon
          name="Xóa bài hát"
          click={() => {
            select(s);
            open("remove");
          }}
        >
          <Trash2 />
        </Icon>
      ) : !queueMode && s.published > 0 ? (
        <Icon
          name="Báo cáo"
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
      say("Đã xóa bài hát");
      if (isSong) go("@" + me?.handle);
      refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const search = (v: string) => {
    setQuery(v);
    const title = v.trim();
    const slug = title ? "search/" + title : "home";
    if (!isSearch && title) window.scrollTo(0, 0);
    history.replaceState(
      null,
      "",
      linkFor(slug),
    );
    setRoute(slug);
  };
  const all = feed.songs;
  const result = isSong ? all[0] : null;
  useEffect(()=>{
    const title=artist?person?.name:isSong?result?.title:isSearch?"Tìm “"+query+"”":
      liked?"Thư viện":personal?"Cá nhân":isHome?"Khám phá âm nhạc":"Tất cả bài hát";
    if(title)document.title=title+" · AURA Music";
  },[route,person,result,query]);
  const lossless = isHome ? all.filter(verified) : [];
  const fresh = all.slice(all.length>1?1:0,7);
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
  const nav = (
    <>
      <a
        href="/"
        data-glass-tab
        draggable={false}
        aria-current={section === "home" ? "page" : undefined}
        onClick={() => {
          setQuery("");
          window.scrollTo(0, 0);
        }}
      >
        <Compass />
        Khám phá
      </a>
      <a href="/thu-vien" data-glass-tab draggable={false} aria-current={liked ? "page" : undefined}>
        <Library />
        Thư viện
      </a>
      <a href="/ca-nhan" data-glass-tab draggable={false} aria-current={section === "personal" ? "page" : undefined}>
        <UserRound />
        Cá nhân
      </a>
    </>
  );
  return (
    <>
      <header>
        <div className="shell topBar">
          <a href="/" className="logo" aria-label="Trang chủ AURA">
            <AudioLines strokeWidth={2.9} />
            AURA
          </a>
          <GlassNav current={section}>{nav}</GlassNav>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
              searchRef.current?.blur();
            }}
          >
            <Search />
            <input
              value={query}
              ref={searchRef}
              placeholder="Tìm bài hát, nghệ sĩ…"
              autoComplete="off"
              maxLength={120}
              aria-label="Tìm bài hát, nghệ sĩ"
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  search("");
                  searchRef.current?.blur();
                }
              }}
            />
            {query && (
              <Icon
                name="Xóa tìm kiếm"
                click={() => {
                  search("");
                  searchRef.current?.focus();
                }}
              >
                <X />
              </Icon>
            )}
          </form>
          <div className="actions">
            <ThemeToggle />
            {me ? (
              <a href="/ca-nhan" className="userButton" aria-label="Tài khoản">
                <Portrait person={me} />
              </a>
            ) : (
              <>
                {loaded && !account.authenticated && (
                  <a className="login btn soft" href={signIn} target="_top">
                    Đăng nhập
                  </a>
                )}
                <button
                  className="btn mint join"
                  disabled={!loaded}
                  onClick={() => needProfile()}
                >
                  Đăng ký
                </button>
              </>
            )}
          </div>
        </div>
      </header>
      <main key={section} className="shell sectionMotion">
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
        {(isHome || route==="all")&& <section aria-label="Lọc nhạc">
          {([["Thể loại",genres,genre,setGenre],["Tâm trạng",moods,mood,setMood]] as const).map(([label,values,value,change])=>
            <div className="filterStrip" role="group" aria-label={label} key={label}>
              {["",...values].map(v=><button key={v} aria-pressed={v===value} onClick={()=>change(v)}>{v||"Mọi "+label.toLowerCase()}</button>)}
            </div>)}
        </section>}
        {isHome && !genre && !mood && trending.length>0 && <section><h2 className="sectionTitle">Thịnh hành · 7 ngày</h2>
          <div className="list">{trending.map(s=>songRow(s,trending))}</div></section>}
        {isHome && featured && (
          <>
            <Spotlight previous={() => setIndex(i => (i + main.length - 1) % main.length)}
              next={() => setIndex(i => (i + 1) % main.length)}>
              <div className="panorama" aria-hidden="true">
                {main.map((s,i) => (
                  <div key={s.id} className={i === index ? "inView" : ""}>
                    <img src={i === 0 && !s.published ? "/highlands.webp" : img(s)} alt=""
                      draggable={false} fetchPriority={i === 0 ? "high" : "low"} />
                  </div>
                ))}
              </div>
              <div className="featurePane optic">
                <GlassEdge src={index || featured.published ? img(featured) : "/highlands.webp"} slide={index}/>
                <div className="featureLabel">
                  <AudioLines size={19} /> TIÊU ĐIỂM
                  {!me && <span>Nghe không cần đăng nhập</span>}
                </div>
                <div aria-live="polite" aria-atomic="true">
                  <h1 key={featured.id}>{featured.title}</h1>
                  <div className="featureMeta">
                    <button onClick={() => openArtist(featured)}>{featured.name}</button>
                    <i />{featured.genre}<i />
                    <Mark s={featured} />
                  </div>
                </div>
                <div className="heroActions">
                  <button className="btn mint" onClick={() => play(featured, all)}>
                    {playIcon(featured)}
                    {playing && current.id === featured.id ? "Tạm dừng" : "Phát ngay"}
                  </button>
                  {heart(featured)}
                  <Icon name="Chia sẻ bài hát" click={() => sharing("song/" + featured.id)}>
                    <Share2 />
                  </Icon>
                </div>
              </div>
              <div className="filmstrip optic" role="group" aria-label="Chọn bài tiêu điểm">
                <Icon name="Tiêu điểm trước" click={() => setIndex((index + main.length - 1) % main.length)}>
                  <ChevronLeft />
                </Icon>
                {main.map((s, i) => (
                  <button className="slidePreview" key={s.id} onClick={() => setIndex(i)}
                    aria-label={s.title} aria-pressed={i === index} title={s.title}>
                    <img src={img(s)} alt="" draggable={false} />
                  </button>
                ))}
                <Icon name="Tiêu điểm sau" click={() => setIndex((index + 1) % main.length)}>
                  <ChevronRight />
                </Icon>
              </div>
            </Spotlight>
            <div className="between sectionTitle">
              <h2>{fresh.length?"Mới phát hành":"Danh mục"}</h2>
              <a href="/tat-ca">Xem tất cả <ChevronRight size={16} /></a>
            </div>
            <div className="cards">
              {fresh.map((s) => (
                <article key={s.id} className="release">
                  <button
                    className="cover"
                    aria-label={(current.id === s.id && playing ? "Tạm dừng " : "Phát ") + s.title}
                    onClick={() => play(s, fresh)}
                  >
                    <img alt="" src={img(s)} decoding="async" />
                    <span className={current.id === s.id && playing ? "show" : ""}>
                      {playIcon(s)}
                    </span>
                  </button>
                  <div className="caption optic">
                    <GlassEdge src={img(s)}/>
                    <div className="songText">
                      <button className="songTitle" title={s.title} onClick={() => play(s, fresh)}>
                        {s.title}
                      </button>
                      <button className="sub" onClick={() => openArtist(s)}>
                        {s.name}
                      </button>
                    </div>
                    {heart(s)}
                  </div>
                </article>
              ))}
            </div>
            {lossless.length>0 && <><div className="between sectionTitle">
              <h2>Góc Lossless</h2>
              <span className="muted">FLAC & WAV</span>
            </div>
            <div className="list">
              {lossless.slice(0, 6).map((s) => songRow(s, lossless))}
            </div></>}
          </>
        )}
        {artist && person && (
          <section className="profileHero">
            <Portrait person={person} />
            <div>
              <div className="kicker">TRANG CÁ NHÂN</div>
              <h1>{person.name}</h1>
              <p>@{person.handle}</p>
              {person.bio && <p className="bio">{person.bio}</p>}
              <div className="group">
                {person.handle === me?.handle ? (
                  <>
                    <button className="btn mint" onClick={upload}>
                      <CloudUpload />
                      Đăng nhạc
                    </button>
                    <button
                      className="btn soft"
                      onClick={() => open("profile")}
                    >
                      <Pencil />
                      Sửa hồ sơ
                    </button>
                  </>
                ) : all.length ? (
                  <button
                    className="btn mint"
                    onClick={() => play(all[0], all)}
                  >
                    {playIcon(all[0])} Phát nhạc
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
                    }}>Báo cáo nghệ sĩ</button>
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
                        say("Đã chặn nghệ sĩ.");
                      } catch (error) { say((error as Error).message); }
                    }}>Chặn nghệ sĩ</button>
                  </>
                )}
                <Icon
                  name="Chia sẻ trang"
                  click={() => sharing("@" + person.handle)}
                >
                  <Share2 />
                </Icon>
              </div>
            </div>
          </section>
        )}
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
      </main>
      <div className="glassAmbient" aria-hidden="true"><img key={current.id} src={img(current)} alt="" decoding="async" /></div>
      <GlassNav current={section} mobile>{nav}</GlassNav>
      <LiquidInteractions />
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
      <aside className="aura-policy-links" aria-label="Chính sách AURA">
        <a href="/rieng-tu">Quyền riêng tư</a><a href="/dieu-khoan">Điều khoản</a><a href="/xoa-tai-khoan">Xóa tài khoản AURA</a>
      </aside>
      {modal==="playlist" && <Playlists add={selected} close={close} play={play} save={pwa.save}/>}
      {pwa.message && !liked && !notice && <button className="toast" onClick={()=>go("library")} role="status">{pwa.message} · Thư viện</button>}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {modal === "profile" && (
        <ProfileBox
          me={me}
          auth={account.authenticated}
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
      {modal === "upload" && me && (
        <UploadBox
          me={me}
          close={close}
          done={() => {
            close();
            go("@" + me.handle);
            refresh();
            say("Đã gửi bài. Bài chưa công khai và đang chờ duyệt.");
          }}
        />
      )}
      {modal === "share" && (
        <Box label="Chia sẻ" close={close}>
          <input readOnly value={share} onFocus={(e) => e.target.select()} />
          <button
            className="btn mint"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(share);
                say("Đã sao chép liên kết");
                close();
              } catch {
                setError("Chọn liên kết ở trên rồi sao chép.");
              }
            }}
          >
            <Link2 />
            Sao chép liên kết
          </button>
          {error && <p role="alert">{error}</p>}
        </Box>
      )}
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
      {modal === "install" && (
        <Box label={pwa.app ? "Ứng dụng AURA" : "Cài ứng dụng"} close={close} variant="installGuide">
          <InstallGuide pwa={pwa}/>
        </Box>
      )}
      {modal === "material" && (
        <Box label="Kính và chuyển động" close={close} variant="materialSettings">
          <MaterialSettings src={img(current)} title={current.title}/>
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
      {modal === "remove" && (
        <Box label="Xóa bài hát?" close={close}>
          <p>
            “{selected.title}” sẽ bị xóa khỏi AURA. Thao tác này không thể hoàn
            tác.
          </p>
          <div className="group">
            <button onClick={close} className="btn soft">
              Hủy
            </button>
            <button onClick={remove} className="btn red">
              Xóa bài hát
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </Box>
      )}
      {modal === "report-artist" && reportedArtist && (
        <Box label="Báo cáo nghệ sĩ" close={close}>
          <form onSubmit={async (e) => {
            e.preventDefault();
            try {
              await call("report-artist/" + reportedArtist.handle, "POST", {reason: new FormData(e.currentTarget).get("reason")});
              close(); say("Đã ghi nhận báo cáo.");
            } catch (err) { setError((err as Error).message); }
          }}>
            <label>Lý do báo cáo {reportedArtist.name}
              <textarea minLength={5} maxLength={500} name="reason" required rows={4} />
            </label>
            <button className="btn mint">Gửi báo cáo</button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Box>
      )}
      {modal === "report" && (
        <Box label="Báo cáo bài hát" close={close}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await call("report/" + selected.id, "POST", {
                  reason: new FormData(e.currentTarget).get("reason"),
                });
                close();
                say("Đã ghi nhận báo cáo.");
              } catch (x) {
                setError((x as Error).message);
              }
            }}
          >
            <label>
              Lý do báo cáo “{selected.title}”
              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={4}
                name="reason"
                placeholder="Mô tả vấn đề về bản quyền hoặc nội dung…"
              />
            </label>
            <button className="btn mint">Gửi báo cáo</button>
            {error && <p role="alert">{error}</p>}
          </form>
        </Box>
      )}
    </>
  );
}
