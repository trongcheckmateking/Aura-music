package vn.aura.music.player;

import android.util.AtomicFile;
import java.io.*;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

/** Private, per-server storage. Only approved AURA album tracks can be saved. */
final class Offline {
  private final File root;
  Offline(Collection c){root=new File(c.getFilesDir(),"albums");}
  private File entry(Song s,String ext){
    if(!Endpoint.track(s.id)||s.origin.isEmpty())throw new IllegalArgumentException();
    try{
      byte[] hash=MessageDigest.getInstance("SHA-256").digest(s.origin.getBytes(StandardCharsets.UTF_8));
      String folder=android.util.Base64.encodeToString(hash,android.util.Base64.URL_SAFE|android.util.Base64.NO_WRAP|android.util.Base64.NO_PADDING);
      return new File(new File(root,folder),s.id+ext);
    }catch(java.security.NoSuchAlgorithmException e){throw new IllegalStateException(e);}
  }
  File audio(Song s){return entry(s,".audio");}
  boolean saved(Song s){
    return s.offline && s.bytes>0 && audio(s).length()==s.bytes && entry(s,".json").isFile();
  }
  synchronized void remove(Song s) throws IOException{
    for(String ext:new String[]{".audio",".json",".part"}){
      File f=entry(s,ext);
      if(f.exists()&&!f.delete())throw new IOException();
    }
  }
  ArrayList<Song> list(String origin){
    ArrayList<Song> result=new ArrayList<>();
    File[] dirs=root.listFiles();
    if(dirs==null)return result;
    for(File d:dirs){
      File[] files=d.listFiles();
      if(files==null)continue;
      for(File f:files)if(f.getName().endsWith(".json")){
        try{
          JSONObject data=new JSONObject(new String(Collection.read(new FileInputStream(f),65536),StandardCharsets.UTF_8));
          if(!origin.equals(data.optString("origin")))continue;
          Song s=new Song(data,origin);
          if(saved(s))result.add(s);
        }catch(Exception ignored){}
      }
    }
    result.sort(Comparator.comparing((Song t)->t.album).thenComparing(t->t.title));
    return result;
  }
  synchronized void download(Song s) throws Exception{
    if(saved(s))return;
    if(!s.offline||s.bytes<=0||s.bytes>300000000||!Endpoint.track(s.id))throw new IOException();
    File dst=audio(s),part=entry(s,".part");
    File dir=dst.getParentFile();
    if(!dir.isDirectory()&&!dir.mkdirs())throw new IOException();
    if(dir.getUsableSpace()<s.bytes+10*1024*1024)throw new IOException();
    HttpsURLConnection c=(HttpsURLConnection)new URL(s.origin+"/api/listen/"+s.id).openConnection();
    c.setInstanceFollowRedirects(false);c.setConnectTimeout(8000);c.setReadTimeout(25000);
    c.setRequestProperty("Accept-Encoding","identity");
    try{
      if(c.getResponseCode()!=200 || !c.getContentType().startsWith("audio/"))throw new IOException();
      try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(part)){
        byte[] buf=new byte[65536];int n;long total=0;
        while((n=in.read(buf))!=-1){
          total+=n;
          if(total>s.bytes)throw new IOException();
          out.write(buf,0,n);
        }
        if(total!=s.bytes)throw new IOException();
      }
      if(!part.renameTo(dst))throw new IOException();
      AtomicFile meta=new AtomicFile(entry(s,".json"));
      FileOutputStream out=meta.startWrite();
      try{
        out.write(s.record.getBytes(StandardCharsets.UTF_8));meta.finishWrite(out);
      }catch(IOException e){meta.failWrite(out);dst.delete();throw e;}
    }finally{c.disconnect();part.delete();}
  }
}
