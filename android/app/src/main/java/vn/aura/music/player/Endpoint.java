package vn.aura.music.player;

import java.net.URI;
import java.util.Locale;

/** A pair code binds the exchange to a single HTTPS origin. */
final class Endpoint {
  final String origin, code;
  Endpoint(String value) {
    String[] parts=value.trim().split("\\|",-1);
    boolean pair=parts.length==3 && "AURA1".equals(parts[0]) && parts[2].matches("[a-f0-9]{32}");
    if(!pair && parts.length!=1)throw new IllegalArgumentException();
    URI u=URI.create(pair?parts[1]:parts[0]);
    String host=u.getHost();
    if(!"https".equals(u.getScheme()) || host==null || !host.contains(".") ||
        !host.matches("[A-Za-z0-9.-]+\\.[A-Za-z]{2,63}") || u.getRawUserInfo()!=null ||
        u.getPort()!=-1 || u.getRawFragment()!=null || u.getRawQuery()!=null ||
        !("".equals(u.getPath())||"/".equals(u.getPath())))throw new IllegalArgumentException();
    origin="https://"+host.toLowerCase(Locale.ROOT);
    code=pair?parts[2]:"";
  }
  static boolean track(String id){return id!=null && id.matches("[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}");}
}
