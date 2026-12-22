package vn.aura.music.player;

import android.app.Dialog;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.text.InputFilter;
import android.view.*;
import android.view.inputmethod.*;
import android.webkit.*;
import android.widget.*;
import java.util.ArrayList;
import static android.view.ViewGroup.LayoutParams.MATCH_PARENT;
import static android.view.ViewGroup.LayoutParams.WRAP_CONTENT;

/** Native search. Only an explicitly selected official player gets an isolated WebView. */
final class Online {
  private final MainActivity a;
  private Dialog panel, viewer;
  private WebView widget;
  private EditText term;
  private LinearLayout results;
  private ScrollView scroll;
  private boolean youtube=true;
  private Search request;
  private static final int F=MATCH_PARENT, W=WRAP_CONTENT;

  Online(MainActivity activity) { a=activity; }

  private Dialog sheet() {
    Dialog d=new Dialog(a,android.R.style.Theme_Material_NoActionBar);
    d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
    d.getWindow().setStatusBarColor(Color.BLACK);
    return d;
  }

  private LinearLayout content(Dialog d,String title) {
    LinearLayout root=a.row(true);
    root.setBackgroundColor(a.BG);
    a.pad(root,18,10,18,12);
    root.setFitsSystemWindows(true);
    d.setContentView(root);
    LinearLayout header=a.add(root,a.row(false),F,54);
    a.flex(header,a.text(title,21,a.WHITE,true));
    a.add(header,a.button("Đóng",0,a.CARD,a.WHITE,d::dismiss),W,44);
    return root;
  }

  void show(String query) {
    if (panel!=null && panel.isShowing()) return;
    panel=sheet();
    LinearLayout root=content(panel,"Nhạc online");
    a.space(root,12);
    LinearLayout modes=a.add(root,a.row(false),F,46);
    term=a.add(root,new EditText(a),F,60);
    term.setHint("Tên bài, nghệ sĩ hoặc liên kết…");
    term.setHintTextColor(a.DIM);
    term.setTextColor(a.WHITE);
    term.setTextSize(15);
    term.setSingleLine(true);
    term.setFilters(new InputFilter[]{new InputFilter.LengthFilter(2048)});
    term.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
    term.setText(query);
    term.setOnEditorActionListener((v,id,e)->{submit();return true;});
    a.add(root,a.button("Tìm hoặc mở liên kết",0,a.MINT,a.INK,this::submit),F,46);
    a.space(root,13);
    a.note(root,"Tìm kiếm gửi từ khóa tới AURA và nguồn đã chọn. Liên kết mở trực tiếp. Chỉ phát khi đang xem.");
    scroll=a.flex(root,new ScrollView(a));
    results=a.add(scroll,a.row(true),F,W);
    panel.setOnDismissListener(d->{cancel(); panel=null;});
    tabs(modes);
    picks("");
    panel.show();
    panel.getWindow().setLayout(F,F);
    panel.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN |
        WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
    root.setFocusableInTouchMode(true);
    root.requestFocus();
  }

  private void tabs(LinearLayout bar) {
    bar.removeAllViews();
    for(int i=0;i<2;i++){
      boolean yt=i==0, chosen=yt==youtube;
      if(!yt) a.space(bar,10);
      LinearLayout tab=a.flex(bar,a.button(yt?"YouTube":"Jamendo",0,
          chosen?a.MINT:a.CARD,chosen?a.INK:a.WHITE,()->{
            if(yt!=youtube){cancel();youtube=yt;tabs(bar);picks("");}
          }));
      tab.setSelected(chosen);
      tab.getLayoutParams().height=F;
    }
  }

  private void message(String text) {
    results.removeAllViews();
    scroll.scrollTo(0,0);
    a.space(results,18);
    a.note(results,text);
  }
  private void row(Source hit) {
    a.space(results,9);
    LinearLayout item=a.add(results,a.row(false),F,66);
    a.glass(item,18);
    a.pad(item,15,0,14,0);
    LinearLayout labels=a.flex(item,a.row(true));
    a.copy(labels,hit.title,15,a.WHITE,true);
    if(!hit.artist.isEmpty()){
      a.space(labels,4);
      a.copy(labels,hit.artist,13,a.DIM,false);
    }
    a.add(item,a.glyph(R.drawable.ic_play,a.MINT,0),19,19);
    a.touch(item,"Mở "+hit.title+" · "+hit.artist,()->open(hit));
  }
  private void picks(String status) {
    message(status.isEmpty()?"Gợi ý để nghe thử":status+" Bạn vẫn có thể dán liên kết hoặc chọn gợi ý.");
    for(Source hit:Source.PICKS) if(hit.youtube==youtube) row(hit);
  }
  private void cancel() {
    if(request!=null) {request.cancel();request=null;}
  }
  private void submit() {
    String q=term.getText().toString().trim();
    a.getSystemService(InputMethodManager.class).hideSoftInputFromWindow(term.getWindowToken(),0);
    cancel();
    Source link=Source.parse(q);
    if(link!=null){picks("");open(link);return;}
    if(q.contains(":") || q.contains("/") || q.startsWith("www.") || q.contains(".com")){
      picks("Cần liên kết HTTPS tới video YouTube hoặc bài hát Jamendo.");
      return;
    }
    if(q.length()<2||q.length()>120){picks("Hãy nhập từ 2 đến 120 ký tự.");return;}
    final boolean yt=youtube;
    final Search job=new Search(a.repo.cloud.host);
    request=job;
    message("Đang tìm trên "+(yt?"YouTube…":"Jamendo…"));
    new Thread(()->{
      try{
        ArrayList<Source> hits=job.fetch(yt,q);
        a.runOnUiThread(()->{
          if(request!=job || !panel.isShowing())return;
          request=null;
          message(hits.isEmpty()?"Chưa có kết quả. Thử tên khác.":"Kết quả trên "+(yt?"YouTube":"Jamendo"));
          for(Source hit:hits) row(hit);
        });
      }catch(Exception ex){
        a.runOnUiThread(()->{
          if(request!=job || !panel.isShowing())return;
          request=null;
          picks(ex instanceof Search.Unavailable ?
              (((Search.Unavailable)ex).status==503?"Nguồn này chưa bật tìm kiếm.":"Đã tới giới hạn tìm kiếm. Hãy thử lại sau.")
              :"Chưa kết nối được nguồn nhạc.");
          a.add(results,a.button("Tìm trên trang gốc",0,a.CARD,a.WHITE,()->external(
            (yt?"https://www.youtube.com/results?search_query=":"https://www.jamendo.com/search?q=")+Uri.encode(q))),F,46);
        });
      }
    },"aura-search").start();
  }

  private void external(String url) {
    try{ a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url))); }
    catch(ActivityNotFoundException ex){a.hint("Chưa có ứng dụng để mở liên kết này.");}
  }

  private void open(Source hit) {
    if(viewer!=null)return;
    if(a.player!=null) a.player.pause();
    if(WebView.getCurrentWebViewPackage()==null || a.width()<236 ||
        a.getResources().getConfiguration().screenHeightDp<355){external(hit.page());return;}
    viewer=sheet();
    LinearLayout page=content(viewer,hit.youtube?"YouTube":"Jamendo");
    a.space(page,14);
    a.copy(page,hit.title,16,a.WHITE,true);
    a.space(page,12);
    try { widget=new WebView(a); }
    catch(RuntimeException unavailable){viewer=null;external(hit.page());return;}
    WebSettings prefs=widget.getSettings();
    prefs.setAllowFileAccess(false);
    prefs.setAllowContentAccess(false);
    prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    prefs.setJavaScriptEnabled(true);
    prefs.setDomStorageEnabled(true);
    prefs.setMediaPlaybackRequiresUserGesture(true);
    prefs.setCacheMode(WebSettings.LOAD_NO_CACHE);
    widget.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest req){
        Uri uri=req.getUrl();
        if(!"https".equals(uri.getScheme()))return true;
        if(!req.isForMainFrame())return false;
        if(req.hasGesture()) external(uri.toString());
        return true;
      }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail detail){
        if(v==widget){hidePlayer();a.hint("Không mở được trình phát. Hãy thử lại.");}
        return true;
      }
    });
    a.flex(page,widget);
    a.space(page,12);
    a.add(page,a.button(hit.youtube?"Mở trên YouTube":"Mở trên Jamendo",0,a.CARD,a.WHITE,
        ()->{hidePlayer(); external(hit.page());}),F,48);
    viewer.setOnDismissListener(d->{if(d==viewer)hidePlayer();});
    viewer.show();
    viewer.getWindow().setLayout(F,F);
    String html="<!doctype html><meta name='viewport' content='width=device-width,initial-scale=1'>"
        +"<style>body{margin:0;background:#000}iframe{display:block;width:100%;height:100vh;border:0}</style>"
        +"<iframe title='Trình phát' referrerpolicy='strict-origin-when-cross-origin' allow='encrypted-media; fullscreen' src='"
        +hit.embed(a.light).replace("&","&amp;")+"'></iframe>";
    widget.loadDataWithBaseURL("https://"+a.getPackageName()+"/",html,"text/html","UTF-8",null);
  }

  void hidePlayer() {
    Dialog d=viewer; viewer=null;
    if(d!=null)d.dismiss();
    WebView w=widget; widget=null;
    if(w!=null){
      if(w.getParent() instanceof ViewGroup)((ViewGroup)w.getParent()).removeView(w);
      w.destroy();
    }
  }
  void dispose(){
    hidePlayer();
    cancel();
    if(panel!=null)panel.dismiss();
  }
}
