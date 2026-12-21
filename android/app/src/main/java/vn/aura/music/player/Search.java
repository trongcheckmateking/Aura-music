package vn.aura.music.player;

import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

final class Search {
  // Only the public JSON endpoint is used. This can point to a separate AURA Worker.
  static final String API = "https://aura-music-trong.im-trong-0113.chatgpt.site/api/sources/";
  private volatile HttpsURLConnection connection;
  private volatile boolean cancelled;

  void cancel() {
    cancelled=true;
    HttpsURLConnection active=connection;
    if (active!=null) active.disconnect();
  }

  ArrayList<Source> fetch(boolean yt,String term) throws Exception {
    String provider=yt?"youtube":"jamendo";
    HttpsURLConnection c=(HttpsURLConnection)new URL(API+provider).openConnection();
    connection=c;
    try {
      if(cancelled) throw new InterruptedIOException();
      c.setInstanceFollowRedirects(false);
      c.setConnectTimeout(6500);
      c.setReadTimeout(10000);
      c.setUseCaches(false);
      c.setRequestMethod("POST");
      c.setRequestProperty("X-Aura","1");
      c.setRequestProperty("Content-Type","application/json");
      c.setRequestProperty("Accept","application/json");
      c.setDoOutput(true);
      byte[] payload=new JSONObject().put("q",term).toString().getBytes(StandardCharsets.UTF_8);
      c.setFixedLengthStreamingMode(payload.length);
      try(OutputStream out=c.getOutputStream()){out.write(payload);}
      int code=c.getResponseCode();
      if(code==503 || code==429) throw new Unavailable(code);
      if(code!=200) throw new IOException();
      ByteArrayOutputStream bytes=new ByteArrayOutputStream();
      try(InputStream in=c.getInputStream()){
        byte[] buf=new byte[4096];
        int n;
        while((n=in.read(buf))!=-1){
          if(cancelled || bytes.size()+n>65536) throw new IOException();
          bytes.write(buf,0,n);
        }
      }
      JSONObject data=new JSONObject(bytes.toString("UTF-8"));
      if(!provider.equals(data.getString("provider"))) throw new IOException();
      JSONArray hits=data.getJSONArray("items");
      ArrayList<Source> result=new ArrayList<>();
      for(int i=0;i<Math.min(12,hits.length());i++){
        JSONObject hit=hits.getJSONObject(i);
        String id=hit.optString("id");
        if(provider.equals(hit.optString("provider")) && Source.valid(yt,id)
            && (yt?"video":"track").equals(hit.optString("kind")))
          result.add(new Source(yt,id,hit.getString("title"),hit.optString("artist")));
      }
      return result;
    } finally { connection=null; c.disconnect(); }
  }
  static final class Unavailable extends IOException {
    final int status;
    Unavailable(int code){status=code;}
  }
}
