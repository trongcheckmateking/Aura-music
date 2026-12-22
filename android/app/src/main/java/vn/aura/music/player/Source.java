package vn.aura.music.player;

import java.net.URI;
import java.util.Locale;

// A result is an opaque provider ID. Never load a URL supplied by a user or a search response.
final class Source {
  final String id, title, artist;

  Source(String id, String title, String artist) {
    if (!valid(id)) throw new IllegalArgumentException("Mã bài không hợp lệ");
    this.id = id;
    this.title = title;
    this.artist = artist;
  }

  static boolean valid(String id) {
    return id != null && id.matches("[a-zA-Z0-9_-]{11}");
  }

  static Source parse(String raw) {
    if (raw.length()>2048) return null;
    try {
      URI u = URI.create(raw.trim());
      if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost()==null ||
          u.getUserInfo()!=null || u.getPort()!=-1) return null;
      String h=u.getHost().toLowerCase(Locale.ROOT), p=u.getRawPath(), id=null;
      if (h.equals("youtu.be") && p.startsWith("/")) id=p.substring(1);
      else if (h.matches("((www|music|m)\\.)?youtube\\.com")) {
        if ("/watch".equals(p) && u.getRawQuery()!=null) {
          for(String kv:u.getRawQuery().split("&")) if (kv.startsWith("v=")) id=kv.substring(2);
        } else if (p.matches("/(shorts|live|embed)/[^/]+")) id=p.split("/")[2];
      }
      return valid(id) ? new Source(id,"YouTube","") : null;
    } catch (IllegalArgumentException bad) { return null; }
  }

  String page() {
    return "https://www.youtube.com/watch?v="+id;
  }
  String embed() {
    return "https://www.youtube-nocookie.com/embed/"+id+"?playsinline=1&autoplay=0";
  }

  static final Source[] PICKS={
      new Source("FN7ALfpGxiI","Nơi này có anh","Sơn Tùng M-TP"),
      new Source("n6Pnzi6r9NU","Bước qua mùa cô đơn","Vũ."),
      new Source("ddaEtFOsFeM","Bài này chill phết","Đen ft. MIN"),
      new Source("yKNxeF4KMsY","Yellow","Coldplay"),
      new Source("60ItHLz5WEA","Faded","Alan Walker")
  };
}
