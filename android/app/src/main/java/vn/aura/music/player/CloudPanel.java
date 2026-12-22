package vn.aura.music.player;

import android.app.*;
import android.content.Intent;
import android.net.Uri;
import android.view.*;
import android.widget.*;
import java.util.ArrayList;
import org.json.*;

/** Owns the network library dialog. Native playback continues when the dialog closes. */
final class CloudPanel {
  private final MainActivity a;
  private final Cloud c;
  private final Dialog dialog;
  private final LinearLayout body;
  private final ScrollView scroll;
  private int page;
  private static final int F=-1,W=-2;

  CloudPanel(MainActivity activity){
    a=activity;c=a.repo.cloud;
    dialog=new Dialog(a,android.R.style.Theme_Material_NoActionBar);
    LinearLayout root=a.row(true);
    root.setBackgroundColor(a.BG);root.setFitsSystemWindows(true);
    a.pad(root,18,12,18,10);
    dialog.setContentView(root);
    LinearLayout top=a.add(root,a.row(false),F,52);
    a.flex(top,a.text("AURA Music",21,a.WHITE,true));
    a.add(top,a.button("Đóng",0,a.CARD,a.WHITE,dialog::dismiss),W,44);
    scroll=a.flex(root,new ScrollView(a));
    body=a.add(scroll,a.row(true),F,W);
    dialog.setOnDismissListener(d->page++);
    dialog.show();dialog.getWindow().setLayout(F,F);
    dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
  }
  private void action(String label,Runnable task){
    a.space(body,9);a.add(body,a.button(label,0,a.CARD,a.WHITE,task),F,48);
  }
  private void header(String title){
    page++;body.removeAllViews();scroll.scrollTo(0,0);
    a.space(body,14);a.copy(body,title,19,a.WHITE,true);a.space(body,9);
  }
  private EditText input(String hint){
    EditText text=a.add(body,new EditText(a),F,56);
    text.setTextColor(a.WHITE);text.setHintTextColor(a.DIM);text.setHint(hint);
    text.setSingleLine(true);text.setSaveEnabled(false);
    text.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
    return text;
  }
  private void web(){
    try{a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(c.host+"/ca-nhan")));}
    catch(Exception e){a.hint("Hãy mở trang Cá nhân trong trình duyệt.");}
  }
  void show(){
    header(c.paired()?"Thư viện · @"+c.handle:"Kết nối AURA");
    a.note(body,c.host);
    if(!c.paired()){
      a.space(body,12);
      a.note(body,"Dán mã từ Cá nhân → Kết nối Android trên web. Bạn cũng có thể nhập địa chỉ HTTPS của máy chủ để nghe ở chế độ khách.");
      EditText field=input("Mã kết nối hoặc địa chỉ HTTPS");
      field.setInputType(android.text.InputType.TYPE_CLASS_TEXT|android.text.InputType.TYPE_TEXT_VARIATION_PASSWORD);
      action("Kết nối",()->{
        try{
          Endpoint endpoint=new Endpoint(field.getText().toString());
          new AlertDialog.Builder(a).setTitle("Kết nối AURA?")
            .setMessage("Chỉ tiếp tục nếu đây là máy chủ của bạn.\n"+endpoint.origin)
            .setNegativeButton("Hủy",null).setPositiveButton("Kết nối",(d,i)->{
              field.setText("");
              c.connect(endpoint,()->{if(dialog.isShowing()){a.hint("Đã kết nối");show();}},a::hint);
            }).show();
        }catch(IllegalArgumentException bad){a.hint("Nhập đúng mã do web tạo hoặc địa chỉ HTTPS.");}
      });
    }else{
      action("Yêu thích",()->catalog("catalog?liked=1","Yêu thích",true));
      action("Danh sách phát",()->lists(null));
      action("Nghe tiếp",this::recent);
      action("Ngắt kết nối",()->{c.disconnect();show();});
    }
    action("Kho nhạc AURA",()->catalog("catalog","Kho nhạc AURA",true));
    action("Hồ sơ và đăng nhạc trên web",this::web);
    a.space(body,16);
    a.note(body,"Tệp riêng trên điện thoại được giữ trên máy. Việc đồng bộ chỉ áp dụng cho nhạc AURA.");
  }
  private void fetch(String path,Cloud.Result callback){
    final int current=page;
    TextView label=a.copy(body,"Đang tải…",14,a.DIM,false);
    c.request("GET",path,null,data->{
      if(page!=current)return;
      body.removeView(label);callback.done(data);
    },msg->{if(page==current)label.setText(msg);});
  }
  void catalog(String path,String title,boolean first){
    if(first){
      header(title);
      action("Quay lại",this::show);
      EditText q=input("Tên bài hoặc nghệ sĩ");
      action("Tìm trong kho AURA",()->catalog("catalog?q="+Uri.encode(q.getText().toString()),"Kết quả tìm kiếm",true));
    }
    fetch(path,data->{
      JSONObject feed=(JSONObject)data;
      JSONArray tracks=feed.getJSONArray("songs");
      songs(tracks,null);
      if(feed.optBoolean("more")){
        String next=path.replaceFirst("[?&]after=.*$","");
        String cursor=next+(next.contains("?")?"&":"?")+"after="+Uri.encode(feed.getString("after"));
        View more=a.button("Xem thêm",0,a.CARD,a.WHITE,()->{
          body.removeViewAt(body.getChildCount()-1);
          catalog(cursor,title,false);
        });
        a.add(body,more,F,47);
      }
    });
  }
  private void songs(JSONArray rows,String list)throws Exception{
    ArrayList<Song> tracks=new ArrayList<>();
    for(int i=0;i<rows.length();i++)tracks.add(c.song(rows.getJSONObject(i)));
    if(tracks.isEmpty())a.note(body,"Chưa có bài hát.");
    else if(c.paired())a.note(body,"Nhấn giữ tên bài để quản lý danh sách phát.");
    for(Song s:tracks){
      LinearLayout row=a.add(body,a.row(false),F,74);
      LinearLayout title=a.flex(row,a.row(true));
      a.copy(title,s.title,16,a.WHITE,true);a.copy(title,s.artist+" · "+s.format,13,a.DIM,false);
      a.touch(title,"Phát "+s.title,()->{a.choose(s,tracks);dialog.dismiss();});
      if(c.paired())title.setOnLongClickListener(v->{
        if(s.bundled){a.hint("Danh sách phát chỉ nhận bản phát hành của nghệ sĩ.");return true;}
        if(list==null)lists(s);
        else new AlertDialog.Builder(a).setTitle("Gỡ khỏi danh sách phát?").setMessage(s.title)
          .setNegativeButton("Hủy",null).setPositiveButton("Gỡ",(d,i)->
            c.request("DELETE","playlists/"+list+"/"+s.id,null,x->playlist(list),a::hint)).show();
        return true;
      });
      boolean on=c.loved(s);
      a.add(row,a.button(on?"♥":"♡",0,a.CARD,on?a.MINT:a.WHITE,()->{
        a.repo.favorite(s);dialog.dismiss();
      }),54,44).setContentDescription(on?"Bỏ yêu thích":"Yêu thích");
    }
  }
  private void lists(Song add){
    header(add==null?"Danh sách phát":"Thêm vào danh sách");
    action("Quay lại",this::show);
    EditText field=input("Tên danh sách mới");
    action("Tạo danh sách",()->{
      String name=field.getText().toString().trim();
      if(name.isEmpty()||name.length()>60){a.hint("Tên cần từ 1 đến 60 ký tự.");return;}
      try{
        JSONObject data=new JSONObject().put("name",name);
        if(add!=null)data.put("tracks",new JSONArray().put(add.id));
        c.request("POST","playlists",data,r->{if(dialog.isShowing())playlist(((JSONObject)r).getString("id"));},a::hint);
      }catch(JSONException ignored){}
    });
    fetch("playlists",data->{
      JSONArray rows=(JSONArray)data;
      for(int i=0;i<rows.length();i++){
        JSONObject list=rows.getJSONObject(i);
        String id=list.getString("id");
        if(!Endpoint.track(id))continue;
        action(list.getString("name"),()->{
          if(add==null)playlist(id);
          else c.request("PUT","playlists/"+id+"/"+add.id,null,r->{if(dialog.isShowing())playlist(id);},a::hint);
        });
      }
    });
  }
  private void playlist(String id){
    header("Danh sách phát");
    action("Quay lại",()->lists(null));
    fetch("playlists/"+id,r->{
      JSONObject list=(JSONObject)r;
      a.copy(body,list.getString("name"),18,a.MINT,true);
      songs(list.getJSONArray("songs"),id);
    });
  }
  private void recent(){
    header("Nghe tiếp");
    action("Quay lại",this::show);
    fetch("history",r->{
      JSONArray rows=(JSONArray)r;
      if(rows.length()==0)a.note(body,"Chưa có bài nào trong lịch sử.");
      for(int i=0;i<rows.length();i++){
        JSONObject item=rows.getJSONObject(i);
        Song s=c.song(item.getJSONObject("song"));
        long offset=item.getLong("seconds")*1000;
        action(s.title+" · "+MainActivity.time(offset),()->{
          if(a.player!=null){a.player.resumeSong(s,offset);dialog.dismiss();}
        });
      }
    });
  }
}
