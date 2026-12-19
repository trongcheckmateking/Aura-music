// Shared by the online app and the small offline player. Reuse the same audio
// element across tracks. Do not hold a screen wake lock or restart on blur.
export function playbackMode(device = navigator) {
  try {
    if (device.audioSession && device.audioSession.type !== "playback")
      device.audioSession.type = "playback";
  } catch { /* AudioSession is optional */ }
}

/**
 * @param {HTMLAudioElement} audio
 * @param {{track:()=>{id:string,title:string,name:string,cover:string},play:()=>void,
 *   next:()=>void,previous:()=>void,wake:()=>void}} actions
 * @param {Navigator} device
 */
export function connectMedia(audio, actions, device = navigator) {
  const session = device.mediaSession;
  const events = new AbortController();
  const listen = (node, type, handler) => node.addEventListener(type,handler,{signal:events.signal});
  const bound = [];
  let identity = "", last = -1, registered = false;

  function updatePosition() {
    if (!session?.setPositionState) return;
    const duration = audio.duration, rate = audio.playbackRate;
    try {
      if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(rate) || rate <= 0)
        return session.setPositionState();
      const position = Math.max(0, Math.min(duration, audio.currentTime || 0));
      session.setPositionState({duration, playbackRate:rate, position});
      last = position;
    } catch { /* Some engines expose only part of Media Session. */ }
  }
  function seek(value, fast = false) {
    if (!Number.isFinite(value) || !Number.isFinite(audio.duration)) return;
    const at = Math.max(0, Math.min(audio.duration, value));
    try {
      if (fast && audio.fastSeek) audio.fastSeek(at);
      else audio.currentTime = at;
      updatePosition();
    } catch { /* Not seekable yet */ }
  }
  function attach() {
    if (registered || !session) return;
    registered = true;
    const handlers = {
      play: () => { playbackMode(device); actions.play(); },
      pause: () => audio.pause(),
      previoustrack: () => actions.previous(),
      nexttrack: () => actions.next(),
      seekto: e => seek(e.seekTime, e.fastSeek),
      seekbackward: e => seek(audio.currentTime - (e.seekOffset || 10)),
      seekforward: e => seek(audio.currentTime + (e.seekOffset || 10)),
      stop: () => {
        audio.pause();
        seek(0);
        clear();
      }
    };
    for (const [key,handler] of Object.entries(handlers)) {
      try { session.setActionHandler(key, handler); bound.push(key); } catch {}
    }
  }
  function sync() {
    if (!audio.getAttribute("src")) { clear(); return; }
    if (!audio.paused) playbackMode(device);
    if (!session || (!registered && audio.paused)) return;
    attach();
    const song = actions.track();
    if (identity !== song.id) {
      const absolute = src => new URL(src, location.origin).href;
      const fields = {title:song.title,artist:song.name,album:"AURA Music"};
      try {
        session.metadata = new MediaMetadata({...fields,artwork:[
          {src:absolute(song.cover)},
          {src:absolute("/pwa/icon-512.png"),sizes:"512x512",type:"image/png"}
        ]});
        identity = song.id;
      } catch {
        try { session.metadata = new MediaMetadata(fields); } catch {}
      }
    }
    try { session.playbackState = audio.paused || audio.ended ? "paused" : "playing"; } catch {}
    updatePosition();
  }
  function clear() {
    if (!registered) return;
    for (const key of bound.splice(0)) {
      try { session.setActionHandler(key,null); } catch {}
    }
    registered = false;
    identity = "";
    try { session.playbackState = "none"; session.metadata = null; } catch {}
    try { session.setPositionState?.(); } catch {}
  }
  for (const name of ["play","playing","pause","ended","loadedmetadata","durationchange","ratechange","seeked","emptied"])
    listen(audio,name,sync);
  listen(audio,"timeupdate",() => {
    if (registered && Math.abs(audio.currentTime-last)>=5) updatePosition();
  });
  listen(audio,"error",clear);
  listen(document,"visibilitychange",() => {
    if (!document.hidden && !audio.paused) actions.wake();
    sync();
  });
  listen(window,"pageshow",sync);
  sync();
  return {sync,disconnect:() => { events.abort(); clear(); }};
}

// A static module URL keeps online playback and offline fallback in sync.
if (typeof window !== "undefined") {
  window.auraMedia={connectMedia, playbackMode};
  window.dispatchEvent(new Event("aura-media-ready"));
}
