"""Run with Python 3 after building the signed APK."""
from pathlib import Path
import hashlib
import json
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

base = Path(__file__).resolve().parents[1] / "app/src/main"
manifest = ET.parse(base / "AndroidManifest.xml").getroot()
android = "{http://schemas.android.com/apk/res/android}"
assert manifest.attrib["package"] == "vn.aura.music.player"
assert {p.get(android+"name") for p in manifest.findall("uses-permission")} == {
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    "android.permission.INTERNET",
    "android.permission.WAKE_LOCK"
}
assert manifest.find("uses-sdk").get(android+"minSdkVersion") == "26"
assert manifest.find("application/service").get(android+"exported") == "false"
assert manifest.find("application/service").get(android+"foregroundServiceType") == "mediaPlayback"
src = "\n".join(x.read_text() for x in (base / "java").rglob("*.java"))
native = base / "java/vn/aura/music/player"
for name in ("MainActivity","Collection","Playback","Glass","GlassPane","Tone"):
    assert not re.search(r"https?://|java\.net\.|WebView|ACTION_VIEW|chatgpt|/api/|INTERNET", (native/(name+".java")).read_text())
assert manifest.find("application").get(android+"usesCleartextTraffic")=="false"
assert "addJavascriptInterface" not in src and "YOUTUBE_API_KEY" not in src and "JAMENDO_CLIENT_ID" not in src
for token in ("onPause()", "online.hidePlayer()", "setAllowFileAccess(false)", "setAllowContentAccess(false)",
              "MIXED_CONTENT_NEVER_ALLOW", "setInstanceFollowRedirects(false)", "w.destroy()", "onRenderProcessGone", "Glass.labelAlpha(", "canvas.drawRoundRect(bounds",
              "X-Aura", "loadDataWithBaseURL", "job.fetch(yt,q)", "request!=job"):
    assert token in src, token
for token in ("auth/redeem", "AndroidKeyStore", "history/", "playlists/", "album/", "X-Aura-Size", "setInstanceFollowRedirects(false)", "Endpoint.track", "Gửi bản thu để duyệt"):
    assert token in src, token
for token in ("ACTION_OPEN_DOCUMENT", "EXTRA_LOCAL_ONLY", "EXTRA_ALLOW_MULTIPLE",
              "takePersistableUriPermission", "releasePersistableUriPermission",
              "MediaSession", "ACTION_AUDIO_BECOMING_NOISY", "ACTION_SEEK_TO",
              "areAnimatorsEnabled", "Khám phá", "Thư viện", "Cá nhân"):
    assert token in src, token
assert manifest.get(android+"versionName")=="1.4.1"
assert manifest.find("application").get(android+"label")=="AURA Music"
for token in ("aura_brand","PorterDuff.Mode.SRC_IN","postOnAnimation(repaint)",
              "showSearch(", "isTouchExplorationEnabled", "METADATA_KEY_GENRE",
              "dock.setBackground(new GradientDrawable", "bar.setBackground(new GradientDrawable",
              "Tuyển tập", "Độ trong của kính", "Kính mờ", "Siêu kính lỏng"):
    assert token in src, token
icon = ET.parse(base/"res/mipmap-anydpi-v26/ic_launcher.xml").getroot()
assert icon.find("foreground").get(android+"drawable")=="@drawable/aura_mark"
assert ET.parse(base/"res/drawable/aura_mark.xml").getroot().get(android+"inset")=="23%"
apk = Path(sys.argv[1])
with zipfile.ZipFile(apk) as z:
    assert z.testzip() is None
    assert len(z.namelist()) == len(set(z.namelist()))
    assert not any(n.lower().endswith((".keystore", ".jks", ".p12", ".pem", ".html", ".js")) for n in z.namelist())
    assert any(n.endswith("/aura_brand.png") for n in z.namelist())
    axml=z.read("AndroidManifest.xml")
    assert any("android.permission.INTERNET".encode(encoding) in axml for encoding in ["utf-8","utf-16le"])
    dex = z.read("classes.dex")
    for value in [b"YOUTUBE_API_KEY", b"JAMENDO_CLIENT_ID", b"addJavascriptInterface", b"http://"]:
        assert value not in dex, value
    for value in [b"/api/sources/",b"Landroid/webkit/WebView;",b"https://www.youtube-nocookie.com/embed/",b"https://widgets.jamendo.com/v3/track/"]:
        assert value in dex, value
    assert b"Landroid/media/session/MediaSession;" in dex and b"Landroid/media/MediaPlayer;" in dex
    entries=json.loads(z.read("assets/collection.json"))
    assert len(entries)==len({s['id'] for s in entries})==9
    for s in entries:
        track="assets"+s["source"]
        cover="assets"+s["cover"]
        assert re.fullmatch("assets/music/t[0-9]+\\.(flac|mp3)",track)
        assert z.getinfo(track).compress_type==zipfile.ZIP_STORED
        assert z.read(track)==(base / track).read_bytes()
        assert z.read(cover)==(base / cover).read_bytes()
    print("PASS native player, bundled audio/cover pairs, media service, restricted online player, HTTPS search")
print("SHA-256",hashlib.sha256(apk.read_bytes()).hexdigest())

if "--decode" in sys.argv:
    import subprocess
    for song in entries:
        track = str(base / ("assets" + song["source"]))
        probe=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_entries","format=duration:stream=sample_rate,codec_name,channels","-of","json",track]))
        assert abs(float(probe["format"]["duration"])-song["duration"]) < 0.2
        assert probe["streams"][0]["channels"]==2 and int(probe["streams"][0]["sample_rate"])==44100
        assert probe["streams"][0]["codec_name"]==song["format"].lower()
        subprocess.run(["ffmpeg","-v","error","-xerror","-threads","1","-i",track,"-f","null","-"],check=True)
    print("PASS decoded 9 tracks, with matching formats and durations")
