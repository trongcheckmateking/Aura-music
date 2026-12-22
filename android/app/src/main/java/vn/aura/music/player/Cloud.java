package vn.aura.music.player;

import android.widget.Toast;
import android.content.res.AssetFileDescriptor;
import android.net.Uri;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

/** Only the selected origin can receive the mobile credential. Never send it to a player. */
final class Cloud {
  static final String DEFAULT="https://aura-music-trong.im-trong-0113.chatgpt.site";
  private final Collection repo;
  private final ExecutorService queue=Executors.newSingleThreadExecutor();
  final HashSet<String> likes=new HashSet<>();
  private final Set<String> pending=new HashSet<>();
  volatile String host;
  private volatile String sealed;
  private int generation;
  String handle="";
  boolean canUpload;
  private static class Expired extends IOException {}
  interface Result {void done(Object value) throws Exception;}
  interface Failed {void error(String message);}

  Cloud(Collection c) {
    repo=c;
    host=c.pref.getString("cloudHost",DEFAULT);
    sealed=c.pref.getString("cloudKey","");
  }
  boolean paired(){return !sealed.isEmpty();}
  boolean owns(Song s){return paired() && !s.local && (s.bundled||host.equals(s.origin));}
  boolean loved(Song s){return owns(s)?likes.contains(s.id):repo.hearts.contains(s.id);}
  void notice(String s){Toast.makeText(repo,s,Toast.LENGTH_SHORT).show();}
  private static Object send(String origin,String token,String method,String path,JSONObject body) throws Exception {
    return transfer(origin,token,method,path,body==null?null:body.toString().getBytes(StandardCharsets.UTF_8),false);
  }
  private static Object transfer(String origin,String token,String method,String path,byte[] bytes,boolean binary)throws Exception{
    HttpsURLConnection c=(HttpsURLConnection)new URL(origin+"/api/"+path).openConnection();
    try {
      c.setConnectTimeout(8000);c.setReadTimeout(12000);c.setUseCaches(false);
      c.setInstanceFollowRedirects(false);c.setRequestMethod(method);
      c.setRequestProperty("X-Aura","1");c.setRequestProperty("Accept","application/json");
      if(!token.isEmpty())c.setRequestProperty("Authorization","Bearer "+token);
      if(bytes!=null){
        c.setRequestProperty("Content-Type",binary?"application/octet-stream":"application/json");
        if(binary){c.setRequestProperty("X-Aura-Size",Integer.toString(bytes.length));c.setReadTimeout(45000);}
        c.setDoOutput(true);c.setFixedLengthStreamingMode(bytes.length);
        try(OutputStream out=c.getOutputStream()){out.write(bytes);}
      } else if("PUT".equals(method)||"POST".equals(method)){
        c.setDoOutput(true);c.setFixedLengthStreamingMode(0);
        c.getOutputStream().close();
      }
      int status=c.getResponseCode();
      if(status==401)throw new Expired();
      if(status<200||status>=300)throw new IOException("HTTP "+status);
      return new JSONTokener(new String(Collection.read(c.getInputStream(),2097152),StandardCharsets.UTF_8)).nextValue();
    } finally {c.disconnect();}
  }
  private void set(String origin,String key){
    generation++;host=origin;sealed=key;likes.clear();pending.clear();handle="";canUpload=false;
    repo.pref.edit().putString("cloudHost",host).putString("cloudKey",key).apply();
    repo.notifyUI();
  }
  void connect(Endpoint target,Runnable ready,Failed failed){
    final int gen=++generation;
    queue.execute(()->{
      try{
        JSONObject info=(JSONObject)send(target.origin,"","GET","auth/status",null);
        if(info.optInt("sync")!=1)throw new IOException();
        String raw=target.code.isEmpty()?"":((JSONObject)send(target.origin,"","POST","auth/redeem",
            new JSONObject().put("code",target.code))).getString("token");
        if(!target.code.isEmpty()&&!raw.matches("[a-f0-9]{64}"))throw new IOException();
        String encrypted=raw.isEmpty()?"":Vault.seal(target.origin,raw);
        repo.main.post(()->{
          if(gen!=generation)return;
          set(target.origin,encrypted);
          if(paired())refresh(ready);else ready.run();
        });
      } catch(Exception e){
        repo.main.post(()->{if(gen==generation) failed.error(e instanceof Expired?
            "Mã đã hết hạn hoặc đã dùng. Hãy tạo mã khác.":"Không kết nối được. Kiểm tra địa chỉ máy chủ AURA và mạng.");});
      }
    });
  }
  void disconnect(){
    final String origin=host,key=sealed;
    set(origin,"");
    queue.execute(()->{
      try{send(origin,Vault.open(origin,key),"POST","auth/logout",null);}
      catch(Exception ex){repo.main.post(()->notice("Đã ngắt tại máy. Hãy thu hồi kết nối trên web nếu cần."));}
    });
  }
  void request(String method,String path,JSONObject body,Result done,Failed failed){
    final int gen=generation;
    final String origin=host,key=sealed;
    queue.execute(()->{
      try{
        Object data=send(origin,Vault.open(origin,key),method,path,body);
        repo.main.post(()->{
          if(gen!=generation)return;
          try{done.done(data);}catch(Exception e){failed.error("Máy chủ trả về dữ liệu không hợp lệ.");}
        });
      }catch(Exception e){
        repo.main.post(()->{
          if(gen!=generation)return;
          if(e instanceof Expired){set(origin,"");failed.error("Phiên hết hạn. Hãy kết nối lại.");}
          else failed.error("Không thể đồng bộ. Kiểm tra mạng và thử lại.");
        });
      }
    });
  }
  void upload(Song s,String title,String album,Collection.Feedback progress){
    if(!canUpload||!paired()||!s.local||!s.format.matches("FLAC|WAV|MP3")){notice("Hãy chọn tệp FLAC, WAV hoặc MP3.");return;}
    final String origin=host,key=sealed;
    repo.io.execute(()->{
      try(AssetFileDescriptor fd=repo.getContentResolver().openAssetFileDescriptor(Uri.parse(s.source),"r")){
        if(fd==null||fd.getLength()<44||fd.getLength()>300000000)throw new IOException();
        long size=fd.getLength();
        String token=Vault.open(origin,key);
        JSONObject fields=new JSONObject().put("title",title).put("album",album).put("bytes",size)
            .put("duration",s.duration/1000.0).put("format",s.format).put("genre","Khác")
            .put("rights",true).put("basis","original").put("terms","2026-12-20.1");
        String id=((JSONObject)send(origin,token,"POST","upload",fields)).getString("id");
        if(!Endpoint.track(id))throw new IOException();
        JSONArray parts=new JSONArray();
        try(DataInputStream in=new DataInputStream(fd.createInputStream())){
          for(long pos=0;pos<size;){
            if(!sealed.equals(key))throw new IOException();
            byte[] part=new byte[(int)Math.min(5242880L,size-pos)];
            in.readFully(part);
            parts.put(transfer(origin,token,"PUT","upload/"+id+"/"+(parts.length()+1),part,true));
            pos+=part.length;
            int percent=(int)(pos*98/size);
            repo.main.post(()->progress.show("Đang gửi · "+percent+"%"));
          }
        }
        if(!sealed.equals(key))throw new IOException();
        send(origin,token,"POST","upload/"+id+"/publish",new JSONObject().put("parts",parts));
        repo.main.post(()->progress.show("Đã gửi. Bản thu đang chờ duyệt."));
      }catch(Exception ex){
        repo.main.post(()->progress.show("Chưa thể gửi. Kiểm tra kết nối, quyền đăng và hạn mức 300 MB trên web."));
      }
    });
  }
  void refresh(){refresh(()->{});}
  void refresh(Runnable ready){
    if(!paired())return;
    request("GET","me",null,data->{
      JSONObject me=(JSONObject)data;
      canUpload=me.optBoolean("canUpload");
      handle=me.getJSONObject("profile").getString("handle");
      JSONArray tracks=me.getJSONArray("likes");
      likes.clear();
      for(int i=0;i<tracks.length();i++)likes.add(tracks.getString(i));
      repo.notifyUI();ready.run();
    },this::notice);
  }
  void favorite(Song s){
    if(!pending.add(s.id))return;
    boolean remove=likes.contains(s.id);
    request(remove?"DELETE":"PUT","favorite/"+s.id,null,data->{
      pending.remove(s.id);
      if(remove)likes.remove(s.id);else likes.add(s.id);
      repo.notifyUI();
    },message->{pending.remove(s.id);notice(message);});
  }
  void save(Song s,long ms){
    if(!owns(s)||ms<1000)return;
    try{request("PUT","history/"+s.id,new JSONObject().put("seconds",Math.min(s.duration,ms)/1000),d->{},m->{});}
    catch(JSONException ignored){}
  }
  Song song(JSONObject data) throws Exception {
    String id=data.getString("id");
    for(Song s:repo.builtins)if(s.id.equals(id))return s;
    if(!Endpoint.track(id)||!("/api/listen/"+id).equals(data.getString("source")))throw new IOException();
    return new Song(data,host);
  }
  String stream(Song s){
    if(!host.equals(s.origin)||!Endpoint.track(s.id))throw new IllegalArgumentException();
    return host+"/api/listen/"+s.id;
  }
}
