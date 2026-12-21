package vn.aura.music.player;

import java.net.URI;
import java.util.Locale;

// A result is an opaque provider ID. Never load a URL supplied by a user or a search response.
final class Source {
  final boolean youtube;
  final String id, title, artist;

  Source(boolean youtube, String id, String title, String artist) {
    if (!valid(youtube, id)) throw new IllegalArgumentException("Mã bài không hợp lệ");
    this.youtube = youtube;
    this.id = id;
    this.title = title;
    this.artist = artist;
  }

  static boolean valid(boolean youtube, String id) {
    return id != null && id.matches(youtube ? "[a-zA-Z0-9_-]{11}" : "[1-9][0-9]{0,11}");
  }

  static Source parse(String raw) {
    if (raw.length()>2048) return null;
    try {
      URI u = URI.create(raw.trim());
      if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost()==null ||
          u.getUserInfo()!=null || u.getPort()!=-1) return null;
      String h=u.getHost().toLowerCase(Locale.ROOT), p=u.getRawPath(), id=null;
      boolean yt=true;
      if (h.equals("youtu.be") && p.startsWith("/")) id=p.substring(1);
      else if (h.matches("((www|music|m)\\.)?youtube\\.com")) {
        if ("/watch".equals(p) && u.getRawQuery()!=null) {
          for(String kv:u.getRawQuery().split("&")) if (kv.startsWith("v=")) id=kv.substring(2);
        } else if (p.matches("/(shorts|live|embed)/[^/]+")) id=p.split("/")[2];
      } else if (h.matches("((www|music)\\.)?jamendo\\.com") &&
                 p.matches("/([a-z]{2}/)?track/[0-9]+(/.*)?")) {
        yt=false;
        id=p.split("/track/",2)[1].split("/")[0];
      } else if (h.equals("jamen.do") && p.startsWith("/t/")) {
        yt=false;
        id=p.substring(3);
      }
      return valid(yt,id) ? new Source(yt,id,yt ? "YouTube" : "Jamendo","") : null;
    } catch (IllegalArgumentException bad) { return null; }
  }

  String page() {
    return youtube ? "https://www.youtube.com/watch?v="+id : "https://www.jamendo.com/track/"+id;
  }
  String embed(boolean light) {
    return youtube ? "https://www.youtube-nocookie.com/embed/"+id+"?playsinline=1&autoplay=0"
        : "https://widgets.jamendo.com/v3/track/"+id+"?layout=standard&autoplay=0&theme="+(light?"light":"dark");
  }

  static final Source[] PICKS={
      new Source(true,"FN7ALfpGxiI","Nơi này có anh","Sơn Tùng M-TP"),
      new Source(true,"n6Pnzi6r9NU","Bước qua mùa cô đơn","Vũ."),
      new Source(true,"ddaEtFOsFeM","Bài này chill phết","Đen ft. MIN"),
      new Source(true,"yKNxeF4KMsY","Yellow","Coldplay"),
      new Source(true,"60ItHLz5WEA","Faded","Alan Walker"),
      new Source(false,"1848357","Mañana será tarde","Fankel"),
      new Source(false,"1451048","Pandora","Alien Waves"),
      new Source(false,"368185","Springtime Eve","Alexander Klein")
  };
}
