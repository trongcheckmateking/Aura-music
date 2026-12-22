package vn.aura.music.player;

import android.app.*;
import android.content.*;
import android.content.res.ColorStateList;
import android.graphics.*;
import android.graphics.drawable.*;
import android.media.AudioManager;
import android.net.Uri;
import android.os.*;
import android.text.*;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;
import java.util.*;

public final class MainActivity extends Activity {
  static final int CLEAR = Color.TRANSPARENT;
  static final int[] ACCENTS = {0xff98f5c0, 0xff86c7ff, 0xffceb2ff, 0xffffb987, 0xffffaacb};
  static final int[] DEEP = {0xff006442, 0xff155493, 0xff653398, 0xff8c3c00, 0xff9b2251};
  int BG, CARD, LINE, MINT, INK, WHITE, DIM;
  boolean light, favorites;
  Rail rail;
  private final Online online=new Online(this);
  String typeface = "sans-serif";
  void palette() {
    light = repo.pref.getBoolean("light", false);
    typeface = repo.pref.getBoolean("serif", false) ? "serif" : "sans-serif";
    int choice = repo.pref.getInt("accent", 0);
    MINT = (light ? DEEP : ACCENTS)[choice];
    INK = light ? Color.WHITE : 0xff06100d;
    BG = light ? Color.WHITE : Color.BLACK;
    clarity = Glass.clamp(repo.pref.getInt("glass", 90));
    byArtist = repo.pref.getBoolean("byArtist", false);
    CARD = light ? 0xffeeeeee : 0xff181818;
    LINE = light ? 0xffd4d4d4 : 0xff2d2d2d;
    WHITE = light ? 0xff10181a : 0xfff6f8f7;
    DIM = light ? 0xff525e67 : 0xffaeb7b4;
    getWindow().setStatusBarColor(BG);
    getWindow().setNavigationBarColor(BG);
    getWindow().getDecorView().setSystemUiVisibility(light
        ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0);
  }

  static int tint(int color, int alpha) {
    return (color & 0xffffff) | (alpha << 24);
  }

  final Glass scrollState = new Glass();
  final WeakHashMap<View, GlassPane> panes = new WeakHashMap<>();
  boolean folded, byArtist, paintQueued, adjusting;
  int clarity;
  String openShelf;
  LinearLayout bar, dock;
  final Runnable repaint = () -> {
    paintQueued = false;
    for (Map.Entry<View, GlassPane> p : panes.entrySet()) {
      View view = p.getKey();
      if (view != null && view.isAttachedToWindow()) finishGlass(view, p.getValue());
    }
  };

  void finishGlass(View v, GlassPane g) {
    int opacity = Glass.opacity(clarity);
    // Clear center, neutral rim highlights. Keep a separate reading veil under floating controls.
    int base = light ? Color.WHITE : Color.BLACK;
    int rim = light ? 0xdddddd : 0x242424;
    g.setColors(new int[]{tint(rim, opacity+19),tint(base,opacity),tint(base,opacity),tint(rim,opacity+9)});
    g.setStroke(Math.max(1,dp(1)), tint(light ? Color.BLACK : Color.WHITE,
                                     Glass.edge(clarity) / (light ? 4 : 3)));
    g.clarity(clarity);
    v.setElevation(dp(1) + dp(2)*clarity/100f);
  }

  void glass(View v, int radius) {
    GlassPane g = new GlassPane(dp(radius), getResources().getDisplayMetrics().density, light);
    finishGlass(v, g);
    v.setBackground(g);
    v.setClipToOutline(true);
    panes.put(v, g);
  }

  void showSearch(boolean hide) {
    if (hide == folded) return;
    folded = hide;
    shadeLabels();
    bar.animate().cancel();
    bar.setImportantForAccessibility(hide ? View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                                          : View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
    float delta = hide ? -bar.getHeight() : 0;
    if (android.animation.ValueAnimator.areAnimatorsEnabled()) {
      bar.animate().translationY(delta).alpha(hide ? 0 : 1).setDuration(hide ? 170 : 210)
          .setInterpolator(new android.view.animation.DecelerateInterpolator()).start();
    } else {
      bar.setTranslationY(delta);
      bar.setAlpha(hide ? 0 : 1);
    }
  }

  // The scroll view and the two floating bars share the same origin.
  // Fade only the moving text. Covers and all control labels stay opaque.
  void shadeLabels() {
    if (body==null || dock==null || sc.getHeight()==0)return;
    int feather=dp(14);
    int top=folded ? -feather : bar.getHeight()-dp(8);
    shade(body,-sc.getScrollY(),top,dock.getTop()+dp(14),feather);
  }

  void shade(View v,int y,int top,int bottom,int feather) {
    if(y>=sc.getHeight() || y+v.getHeight()<=0)return;
    if(v instanceof TextView){
      float alpha=Glass.labelAlpha(y+v.getHeight()/2,top,bottom,feather);
      if(v.getAlpha()!=alpha)v.setAlpha(alpha);
    } else if(v instanceof ViewGroup){
      ViewGroup parent=(ViewGroup)v;
      for(int i=0;i<parent.getChildCount();i++){
        View child=parent.getChildAt(i);
        shade(child,y+child.getTop(),top,bottom,feather);
      }
    }
  }

  void persistGlass() {
    if (repo.pref.getInt("glass", 90) != clarity) repo.pref.edit().putInt("glass", clarity).apply();
  }

  void glassControl() {
    space(body, 18);
    LinearLayout labels = add(body, row(false), F, W);
    flex(labels, text("Kính mờ", 14, WHITE, true));
    TextView level = add(labels, text(clarity + "%", 13, MINT, true), 48, W);
    level.setGravity(Gravity.CENTER);
    TextView right = flex(labels, text("Siêu kính lỏng", 14, WHITE, true));
    right.setGravity(Gravity.END);
    SeekBar knob = add(body, new SeekBar(this), F, 50);
    knob.setMax(100);
    knob.setProgress(clarity);
    knob.setProgressTintList(ColorStateList.valueOf(MINT));
    knob.setThumbTintList(ColorStateList.valueOf(MINT));
    knob.setContentDescription("Độ trong của kính");
    knob.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
      boolean tracking;
      public void onStartTrackingTouch(SeekBar v) {
        tracking = adjusting = true;
        v.getParent().requestDisallowInterceptTouchEvent(true);
      }
      public void onProgressChanged(SeekBar v,int value,boolean user) {
        if (!user) return;
        clarity = Glass.clamp(value);
        level.setText(clarity + "%");
        if (!paintQueued) { paintQueued = true; frame.postOnAnimation(repaint); }
        if (!tracking) persistGlass();
      }
      public void onStopTrackingTouch(SeekBar v) {
        tracking = adjusting = false;
        v.getParent().requestDisallowInterceptTouchEvent(false);
        persistGlass();
      }
    });
  }

  void inset(View v, int x, int y) {
    ViewGroup.MarginLayoutParams m = (ViewGroup.MarginLayoutParams)v.getLayoutParams();
    m.setMargins(dp(x), dp(y), dp(x), dp(y));
  }
  static final int F = -1, W = -2;
  Collection repo;
  Playback player;
  Handler handler = new Handler(Looper.getMainLooper());
  FrameLayout frame;
  LinearLayout screen, body, top, mini, nav, full;
  ScrollView sc;
  EditText search;
  TextView title, by, bigTitle, bigBy, bigInfo, now, end, clock;
  ImageView smallCover, smallLike, smallPlay, bigCover, bigLike, bigPlay, shuffle, repeat, toneButton;
  ProgressBar meter;
  SeekBar seek;
  int tab = 0, limit = 40;
  boolean bound, dragging, suppress, screenOn;
  String lastState = "";
  final Runnable pulse =
      new Runnable() {
        public void run() {
          if (screenOn) {
            syncProgress();
            handler.postDelayed(this, 400);
          }
        }
      };
  final ServiceConnection link =
      new ServiceConnection() {
        public void onServiceConnected(ComponentName n, IBinder b) {
          player = ((Playback.Access) b).service();
          player.observer = MainActivity.this::renderPlayer;
          renderPlayer();
          renderBody();
        }

        public void onServiceDisconnected(ComponentName n) {
          player = null;
        }
      };

  int dp(int n) {
    return Math.round(n * getResources().getDisplayMetrics().density);
  }

  int dim(int n) {
    return n < 0 ? n : dp(n);
  }

  int width() {
    return getResources().getConfiguration().screenWidthDp;
  }

  LinearLayout row(boolean vertical) {
    LinearLayout v = new LinearLayout(this);
    v.setOrientation(vertical ? LinearLayout.VERTICAL : LinearLayout.HORIZONTAL);
    v.setGravity(vertical ? Gravity.START : Gravity.CENTER_VERTICAL);
    return v;
  }

  <T extends View> T add(ViewGroup parent, T child, int w, int h) {
    if (parent instanceof LinearLayout)
      parent.addView(child, new LinearLayout.LayoutParams(dim(w), dim(h)));
    else parent.addView(child, new FrameLayout.LayoutParams(dim(w), dim(h)));
    return child;
  }

  <T extends View> T flex(LinearLayout parent, T child) {
    boolean column = parent.getOrientation() == LinearLayout.VERTICAL;
    parent.addView(child, new LinearLayout.LayoutParams(column ? F : 0, column ? 0 : W, 1f));
    return child;
  }

  void pad(View v, int l, int t, int r, int b) {
    v.setPadding(dp(l), dp(t), dp(r), dp(b));
  }

  void space(LinearLayout p, int n) {
    add(p, new Space(this), n, n);
  }

  GradientDrawable shape(int bg, int radius) {
    GradientDrawable s = new GradientDrawable();
    s.setColor(bg);
    s.setCornerRadius(dp(radius));
    return s;
  }

  void rounded(View v, int bg, int radius) {
    v.setBackground(shape(bg, radius));
    v.setClipToOutline(true);
  }

  void touch(View v, String desc, Runnable action) {
    v.setContentDescription(desc);
    v.setOnClickListener(x -> action.run());
    v.setFocusable(true);
    if (!(v instanceof EditText))
      v.setForeground(
          new RippleDrawable(ColorStateList.valueOf(tint(MINT, 41)), null, shape(WHITE, 12)));
  }

  TextView text(String str, int size, int color, boolean bold) {
    TextView x = new TextView(this);
    x.setText(str);
    x.setTextColor(color);
    x.setTextSize(size);
    x.setTypeface(Typeface.create(typeface, bold ? Typeface.BOLD : Typeface.NORMAL));
    x.setGravity(Gravity.CENTER_VERTICAL);
    x.setIncludeFontPadding(false);
    x.setMaxLines(1);
    x.setEllipsize(TextUtils.TruncateAt.END);
    return x;
  }

  TextView copy(LinearLayout p, String str, int sp, int color, boolean bold) {
    return add(p, text(str, sp, color, bold), F, W);
  }

  void note(LinearLayout p, String str) {
    TextView t = copy(p, str, 14, DIM, false);
    t.setMaxLines(8);
    t.setLineSpacing(dp(2), 1f);
  }

  ImageView glyph(int res, int c, int inner) {
    ImageView v = new ImageView(this);
    v.setImageResource(res);
    v.setColorFilter(c);
    v.setScaleType(ImageView.ScaleType.FIT_CENTER);
    pad(v, inner, inner, inner, inner);
    return v;
  }

  ImageView icon(ViewGroup p, int res, int c, int box, int size, String desc, Runnable task) {
    ImageView v = add(p, glyph(res, c, (box - size) / 2), box, box);
    touch(v, desc, task);
    return v;
  }

  LinearLayout button(String label, int res, int bg, int fg, Runnable task) {
    LinearLayout b = row(false);
    b.setGravity(Gravity.CENTER);
    rounded(b, bg, 24);
    pad(b, 16, 0, 16, 0);
    if (res != 0) {
      add(b, glyph(res, fg, 0), 18, 18);
      space(b, 8);
    }
    add(b, text(label, 14, fg, true), W, W);
    touch(b, label, task);
    return b;
  }

  ImageView art(ViewGroup p, int n, int rounding) {
    ImageView i = add(p, new ImageView(this), n, n);
    i.setScaleType(ImageView.ScaleType.CENTER_CROP);
    rounded(i, CARD, rounding);
    return i;
  }

  void picture(ImageView i, Song t) {
    String k = t == null ? "hero" : t.id;
    if (k.equals(i.getTag())) return;
    i.setTag(k);
    Bitmap b = repo.pictures.get(k);
    i.setImageBitmap(b);
    if (b == null)
      repo.io.execute(
          () -> {
            Bitmap bitmap = repo.picture(t);
            handler.post(
                () -> {
                  if (!isDestroyed() && k.equals(i.getTag())) i.setImageBitmap(bitmap);
                });
          });
  }

  void hint(String s) {
    if (!isDestroyed()) Toast.makeText(this, s, Toast.LENGTH_SHORT).show();
  }

  @Override
  public void onCreate(Bundle state) {
    super.onCreate(state);
    repo = (Collection) getApplication();
    palette();
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    if (state != null) {
      tab = state.getInt("tab", 0);
      favorites = state.getBoolean("favorites", false);
    }
    frame = new FrameLayout(this);
    frame.setBackgroundColor(BG);
    screen = add(frame, row(true), F, F);
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      frame.setOnApplyWindowInsetsListener(
          (v, ins) -> {
            Insets a =
                ins.getInsets(
                    WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout()
                        | WindowInsets.Type.ime());
            frame.setPadding(a.left, a.top, a.right, a.bottom);
            return ins;
          });
    }
    setContentView(frame);
    top = add(screen, row(false), F, 61);
    pad(top, 18, 2, 8, 0);
    ImageView logo = add(top, new ImageView(this), 32, 32);
    logo.setImageResource(R.drawable.aura_brand);
    if (light) logo.setColorFilter(0xff00684e, PorterDuff.Mode.SRC_IN);
    space(top, 7);
    TextView brand = flex(top, text("AURA", 23, WHITE, true));
    brand.setLetterSpacing(.085f);
    touch(brand, "Về Khám phá", () -> change(0));
    TextView badge = text("Nhạc online", 13, MINT, true);
    badge.setLetterSpacing(.07f);
    pad(badge, 11, 0, 11, 0);
    glass(badge, 22);
    touch(badge, "Nhạc online", () -> {
      keyboard();
      online.show(search.getText().toString());
    });
    add(top, badge, W, 44);
    space(top, 4);
    icon(top, R.drawable.ic_folder_plus, WHITE, 46, 23, "Thêm nhạc từ máy", this::picker);
    FrameLayout stage = flex(screen, new FrameLayout(this));
    sc = add(stage, new ScrollView(this), F, F);
    bar = add(stage, row(false), F, W);
    pad(bar, 18, 3, 18, 9);
    bar.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
        new int[]{tint(BG, 128), tint(BG, 140), tint(BG, 118), CLEAR}));
    LinearLayout field = add(bar, row(false), F, 44);
    glass(field, 23);
    pad(field, 14, 0, 4, 0);
    add(field, glyph(R.drawable.ic_search, DIM, 0), 19, 19);
    search = flex(field, new EditText(this));
    search.setBackground(null);
    pad(search, 10, 8, 0, 8);
    search.setTextSize(15);
    search.setTextColor(WHITE);
    search.setHint("Tìm bài hát, nghệ sĩ…");
    search.setHintTextColor(WHITE);
    search.setShadowLayer(dp(3),0,0,BG);
    search.setSingleLine(true);
    search.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH);
    search.setOnEditorActionListener(
        (v, id, e) -> {
          keyboard();
          return true;
        });
    ImageView clear =
        icon(
            field,
            R.drawable.ic_x,
            DIM,
            38,
            18,
            "Xóa tìm kiếm",
            () -> {
              search.setText("");
              keyboard();
            });
    clear.setVisibility(View.GONE);
    search.addTextChangedListener(
        new TextWatcher() {
          public void beforeTextChanged(CharSequence s, int a, int n, int c) {}

          public void onTextChanged(CharSequence s, int a, int b, int c) {}

          public void afterTextChanged(Editable s) {
            clear.setVisibility(s.length() > 0 ? View.VISIBLE : View.GONE);
            if (!suppress) {
              limit = 40;
              renderBody();
              sc.scrollTo(0, 0);
            }
          }
        });
    screen.setFocusableInTouchMode(true);
    screen.requestFocus();
    android.view.accessibility.AccessibilityManager accessibility =
        getSystemService(android.view.accessibility.AccessibilityManager.class);
    sc.setOnScrollChangeListener((v,x,y,oldX,oldY) -> {
      boolean hide=scrollState.scroll(y,oldY,dp(23),search.hasFocus() || accessibility.isTouchExplorationEnabled());
      if(hide==folded)shadeLabels();
      else showSearch(hide);
    });
    search.setOnFocusChangeListener((v, focused) -> { if (focused) showSearch(false); });
    sc.setVerticalScrollBarEnabled(false);
    body = add(sc, row(true), F, W);
    // Let content pass under the panes. Leave room for the last row even at large font sizes.
    dock = add(stage, row(true), F, W);
    ((FrameLayout.LayoutParams)dock.getLayoutParams()).gravity = Gravity.BOTTOM;
    // The neutral fade softens text crossing behind the controls and keeps artwork visible.
    pad(dock, 0, 14, 0, 0);
    dock.setBackground(new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM,
        new int[]{CLEAR, tint(BG, 108), tint(BG, 132), tint(BG, 132), tint(BG, 106),
                  tint(BG, 92), tint(BG, 130), tint(BG, 141), tint(BG, 132), tint(BG, 94)}));
    View.OnLayoutChangeListener safe = (v,l,t,r,b,ol,ot,or,ob) -> {
      int first = bar.getHeight() + dp(7), last = dock.getHeight()+dp(18);
      if (body.getPaddingTop()!=first || body.getPaddingBottom()!=last)
        body.setPadding(dp(18),first,dp(18),last);
    };
    bar.addOnLayoutChangeListener(safe);
    dock.addOnLayoutChangeListener(safe);
    sc.getViewTreeObserver().addOnGlobalLayoutListener(this::shadeLabels);
    mini = add(dock, row(false), F, 68);
    glass(mini, 23);
    inset(mini, 12, 0);
    pad(mini, 13, 0, 6, 0);
    touch(mini, "Mở trình phát", this::expand);
    smallCover = art(mini, 44, 11);
    space(mini, 11);
    LinearLayout labels = flex(mini, row(true));
    title = copy(labels, "AURA Music", 15, WHITE, true);
    space(labels, 4);
    by = copy(labels, "", 13, DIM, false);
    title.setShadowLayer(dp(3),0,0,BG);
    by.setShadowLayer(dp(3),0,0,BG);
    smallLike = icon(mini, R.drawable.ic_heart, DIM, 42, 20, "Yêu thích", this::love);
    smallPlay =
        icon(
            mini,
            R.drawable.ic_play,
            INK,
            38,
            18,
            "Phát",
            () -> {
              if (player != null) player.toggle();
            });
    rounded(smallPlay, MINT, 22);
    icon(
        mini,
        R.drawable.ic_skip_forward,
        WHITE,
        44,
        20,
        "Tiếp theo",
        () -> {
          if (player != null) player.next(1, false);
        });
    meter =
        add(dock, new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal), F, 3);
    inset(meter, 31, 1);
    meter.setMax(1000);
    meter.setProgressTintList(ColorStateList.valueOf(MINT));
    rail = add(dock, new Rail(), F, 64);
    nav = rail;
    inset(nav, 12, 7);
    glass(nav, 32);
    repo.changed =
        () -> {
          renderBody();
          renderPlayer();
        };
    bound = bindService(new Intent(this, Playback.class), link, BIND_AUTO_CREATE);
    renderNav();
    renderBody();
  }

  @Override
  protected void onStart() {
    super.onStart();
    screenOn = true;
    repo.cloud.refresh();
    handler.removeCallbacks(pulse);
    pulse.run();
    renderPlayer();
  }

  @Override
  protected void onPause() {
    online.hidePlayer();
    super.onPause();
  }

  @Override
  protected void onStop() {
    persistGlass();
    screenOn = false;
    handler.removeCallbacks(pulse);
    super.onStop();
  }

  @Override
  protected void onDestroy() {
    online.dispose();
    frame.removeCallbacks(repaint);
    if (player != null) player.observer = null;
    repo.changed = null;
    handler.removeCallbacksAndMessages(null);
    if (bound) unbindService(link);
    super.onDestroy();
  }

  @Override
  protected void onSaveInstanceState(Bundle b) {
    super.onSaveInstanceState(b);
    b.putInt("tab", tab);
    b.putBoolean("favorites", favorites);
  }

  void keyboard() {
    getSystemService(InputMethodManager.class).hideSoftInputFromWindow(search.getWindowToken(), 0);
    search.clearFocus();
  }

  void change(int n) {
    collapse();
    keyboard();
    tab = n;
    showSearch(false);
    scrollState.scroll(0, 0, 1, true);
    limit = 40;
    suppress = true;
    search.setText("");
    suppress = false;
    renderNav();
    renderBody();
    sc.scrollTo(0, 0);
  }

  void renderNav() {
    String[] names = {"Khám phá", "Thư viện", "Cá nhân"};
    int[] icons = {R.drawable.ic_house, R.drawable.ic_library, R.drawable.ic_circle_user_round};
    if (nav.getChildCount() == 0) {
      for (int i = 0; i < names.length; i++) {
        final int idx = i;
        LinearLayout cell = flex(nav, row(true));
        cell.getLayoutParams().height = F;
        cell.setGravity(Gravity.CENTER);
        add(cell, glyph(icons[i], DIM, 0), 21, 21);
        space(cell, 4);
        add(cell, text(names[i], 12, DIM, true), W, W);
        touch(cell, names[i], () -> change(idx));
      }
    }
    for (int i = 0; i < names.length; i++) {
      int color = i == tab ? MINT : DIM;
      LinearLayout cell = (LinearLayout)nav.getChildAt(i);
      cell.setSelected(i == tab);
      ((ImageView)cell.getChildAt(0)).setColorFilter(color);
      ((TextView)cell.getChildAt(2)).setTextColor(color);
    }
    rail.select(tab);
  }

  /** Keep all three touch targets stable while sliding the highlight beneath them. */
  final class Rail extends LinearLayout {
    final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    final RectF lens = new RectF();
    final int slop = ViewConfiguration.get(MainActivity.this).getScaledTouchSlop();
    float position = tab, startX;
    int startTab, pointer = -1;
    boolean moving;
    android.animation.ValueAnimator animation;

    Rail() {
      super(MainActivity.this);
      setOrientation(HORIZONTAL);
      setLayoutDirection(LAYOUT_DIRECTION_LTR);
      setWillNotDraw(false);
    }

    void select(int item) {
      if (animation != null) animation.cancel();
      if (getWidth() == 0 || moving || !android.animation.ValueAnimator.areAnimatorsEnabled()) {
        position = item;
        invalidate();
        return;
      }
      animation = android.animation.ValueAnimator.ofFloat(position, item);
      animation.setDuration(315);
      animation.setInterpolator(new android.view.animation.OvershootInterpolator(1.32f));
      animation.addUpdateListener(a -> { position = (float)a.getAnimatedValue(); invalidate(); });
      animation.start();
    }

    @Override protected void onDraw(Canvas canvas) {
      super.onDraw(canvas);
      float width = getWidth() / 3f;
      float offset = Math.max(-.02f, Math.min(2.02f, position)) * width;
      float radius = getHeight() * .5f;
      lens.set(offset + dp(5), dp(5), offset + width - dp(5), getHeight() - dp(5));
      paint.setStyle(Paint.Style.FILL);
      paint.setColor(tint(light ? Color.BLACK : Color.WHITE, 13 + (100-clarity)/4));
      canvas.drawRoundRect(lens, radius, radius, paint);
      paint.setStyle(Paint.Style.STROKE);
      paint.setStrokeWidth(1.5f);
      paint.setColor(tint(light ? Color.BLACK : Color.WHITE, Glass.edge(clarity)));
      canvas.drawRoundRect(lens, radius, radius, paint);
    }

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
      int action = e.getActionMasked();
      if (action == MotionEvent.ACTION_DOWN) {
        pointer = e.getPointerId(0);
        startTab = tab;
        moving = false;
        startX = e.getX();
      }
      int index = e.findPointerIndex(pointer);
      if (action == MotionEvent.ACTION_POINTER_UP && e.getPointerId(e.getActionIndex()) == pointer) {
        int other = e.getActionIndex() == 0 ? 1 : 0;
        pointer = e.getPointerId(other);
        startX = e.getX(other);
        return moving || super.dispatchTouchEvent(e);
      }
      if (index < 0) { index = 0; action = MotionEvent.ACTION_CANCEL; }
      if (action == MotionEvent.ACTION_MOVE && !moving && Math.abs(e.getX(index) - startX) > slop) {
        moving = true;
        MotionEvent cancel = MotionEvent.obtain(e);
        cancel.setAction(MotionEvent.ACTION_CANCEL);
        super.dispatchTouchEvent(cancel);
        cancel.recycle();
      }
      if (!moving) return super.dispatchTouchEvent(e);
      float finger = e.getX(index) * 3f / Math.max(1, getWidth());
      int item = Glass.target(e.getX(index), getWidth());
      boolean cancel = action == MotionEvent.ACTION_CANCEL ||
          e.getY(index) < -slop || e.getY(index) > getHeight() + slop;
      if (cancel) item = startTab;
      if (item != tab) change(item);
      if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
        moving = false;
        select(tab);
      } else if (!cancel && android.animation.ValueAnimator.areAnimatorsEnabled()) {
        position = Math.max(0f, Math.min(2f, finger - .5f));
        invalidate();
      }
      return true;
    }
  }

  void heading(String name) {
    space(body, 17);
    copy(body, name, 21, WHITE, true);
    space(body, 10);
  }

  void renderBody() {
    body.removeAllViews();
    String q = Collection.fold(search.getText().toString());
    if (!q.isEmpty()) {
      heading("Kết quả tìm kiếm");
      ArrayList<Song> hits = new ArrayList<>();
      for (Song s : repo.all())
        if (Collection.fold(s.title + " " + s.artist).contains(q)) hits.add(s);
      add(body,button("Tìm trên YouTube hoặc Jamendo",0,CARD,WHITE,()-> {
        keyboard();
        online.show(search.getText().toString());
      }),F,46);
      space(body,9);
      add(body,button("Tìm trong kho AURA",0,CARD,WHITE,()->{
        keyboard();new CloudPanel(this).catalog("catalog?q="+Uri.encode(search.getText().toString()),"Kết quả tìm kiếm",true);
      }),F,46);
      space(body,12);
      if (hits.isEmpty()) note(body, "Chưa có bài phù hợp trên máy.");
      else tracks(body, hits, true);
      return;
    }
    if (tab == 0) explore();
    else if (tab == 1) library();
    else preferences();
  }

  void library() {
    heading("Thư viện");
    add(body,button("Kho nhạc và đồng bộ",R.drawable.ic_disc_3,CARD,WHITE,()->new CloudPanel(this).show()),F,46);
    space(body,12);
    LinearLayout filters = add(body, row(false), F, 44);
    for (int i = 0; i < 2; i++) {
      final boolean liked = i == 1;
      boolean active = favorites == liked;
      String label = liked ? "Yêu thích" : "Nhạc máy";
      if (liked) space(filters, 9);
      LinearLayout chip = flex(filters, button(label, liked ? R.drawable.ic_heart : R.drawable.ic_music,
          active ? MINT : CARD, active ? INK : WHITE, () -> {
            favorites = liked;
            limit = 40;
            renderBody();
            sc.scrollTo(0, 0);
          }));
      chip.getLayoutParams().height = F;
      chip.setSelected(active);
    }
    space(body, 18);
    if (favorites) {
      if(repo.cloud.paired()){
        add(body,button("Yêu thích trên AURA",R.drawable.ic_heart,CARD,MINT,()->new CloudPanel(this).catalog("catalog?liked=1","Yêu thích",true)),F,46);
      }
      ArrayList<Song> likes = new ArrayList<>();
      for (Song t : repo.all()) if (repo.cloud.loved(t)) likes.add(t);
      if (likes.isEmpty()) note(body, "Chạm vào trái tim cạnh tên bài để lưu vào đây.");
      else tracks(body, likes, true);
      return;
    }
    add(body, button("Thêm nhạc từ máy", R.drawable.ic_folder_plus, CARD, WHITE, this::picker), F, 48);
    space(body, 12);
    if (!repo.files.isEmpty()) {
      copy(body, repo.files.size() + " bài trên máy", 15, DIM, true);
      space(body, 6);
      tracks(body, repo.files, true);
    } else {
      note(body, "Chọn một hoặc nhiều bài từ bộ nhớ điện thoại. AURA giữ nguyên tệp gốc ở thư mục của bạn.");
      heading("Nhạc có sẵn");
      tracks(body, repo.builtins, true);
    }
  }

  void preferences() {
    heading("Cá nhân");
    LinearLayout box = add(body, row(true), F, W);
    glass(box, 22);
    pad(box, 18, 18, 18, 18);
    copy(box, "AURA Music", 20, WHITE, true);
    space(box, 7);
    note(box, repo.files.size() + " bài trên máy   ·   " + repo.hearts.size() + " bài yêu thích");
    space(box, 15);
    add(box, button("Thêm nhạc từ máy", R.drawable.ic_plus, MINT, INK, this::picker), W, 45);
    space(box,9);
    add(box, button(repo.cloud.paired()?"Thư viện · @"+repo.cloud.handle:"Kết nối AURA", R.drawable.ic_smartphone, CARD, WHITE,
        ()->new CloudPanel(this).show()), F, 45);
    heading("Giao diện");
    glassControl();
    add(body, button(light ? "Dùng nền đen" : "Dùng nền sáng", R.drawable.ic_moon, CARD, WHITE,
        () -> { repo.pref.edit().putBoolean("light", !light).apply(); recreate(); }), F, 47);
    space(body, 10);
    boolean serif = typeface.equals("serif");
    add(body, button(serif ? "Đổi sang chữ hệ thống" : "Đổi sang chữ có chân", 0, CARD, WHITE,
        () -> { repo.pref.edit().putBoolean("serif", !serif).apply(); recreate(); }), F, 47);
    space(body, 18);
    copy(body, "Màu chủ đạo", 15, WHITE, true);
    space(body, 6);
    String[] colors = {"Bạc hà", "Xanh trời", "Tím", "Cam", "Hồng"};
    LinearLayout choices = add(body, row(false), F, 52);
    for (int i = 0; i < colors.length; i++) {
      final int index = i;
      LinearLayout slot = flex(choices, row(true));
      slot.setGravity(Gravity.CENTER);
      slot.getLayoutParams().height = F;
      int color = (light ? DEEP : ACCENTS)[i];
      TextView tick = add(slot, text(color == MINT ? "✓" : "", 18, INK, true), 36, 36);
      tick.setGravity(Gravity.CENTER);
      rounded(tick, color, 20);
      touch(slot, colors[i], () -> {
        if (color != MINT) {
          repo.pref.edit().putInt("accent", index).apply();
          recreate();
        }
      });
      slot.setSelected(color == MINT);
    }
    heading("Hẹn giờ tắt nhạc");
    add(body, button(timerLabel(), R.drawable.ic_moon, CARD, WHITE, this::sleep), F, 46);
    space(body, 10);
    add(body, button("Bộ chỉnh âm", R.drawable.ic_audio_lines, CARD, WHITE, this::equalizer), F, 46);
    space(body, 20);
    note(body, "Ứng dụng chỉ đọc các bài bạn chọn. Khi gỡ bài khỏi thư viện, tệp gốc vẫn còn trên máy.");
    space(body, 12);
    note(body, "AURA Music   ·   1.4.0   ·   " + repo.builtins.size() + " bản nhạc mẫu");
  }

  void explore() {
    List<Song> source = repo.files.isEmpty() ? repo.builtins : repo.files;
    Song featured = repo.files.isEmpty() ? source.get(0) : source.get(source.size() - 1);
    FrameLayout hero = add(body, new FrameLayout(this), F, width() > 540 ? 238 : 199);
    rounded(hero, CARD, 19);
    ImageView back = add(hero, new ImageView(this), F, F);
    back.setScaleType(ImageView.ScaleType.CENTER_CROP);
    picture(back, featured.local ? featured : null);
    View shade = add(hero, new View(this), F, F);
    shade.setBackground(
        new GradientDrawable(
            GradientDrawable.Orientation.LEFT_RIGHT,
            new int[] {0xe4010907, 0x8a0b1410, 0x2003130a}));
    LinearLayout l = add(hero, row(true), F, F);
    l.setGravity(Gravity.CENTER_VERTICAL);
    pad(l, 18, 0, 14, 0);
    TextView kicker = copy(l, featured.local ? "VỪA THÊM" : "TIÊU ĐIỂM", 12, ACCENTS[repo.pref.getInt("accent",0)], true);
    kicker.setLetterSpacing(.14f);
    space(l, 10);
    copy(l, featured.title, width() < 360 ? 26 : 32, Color.WHITE, true);
    space(l, 6);
    copy(l, featured.artist + "   ·   " + featured.format, 14, Color.WHITE, false);
    space(l, 21);
    boolean live = player != null && player.playing && player.song.id.equals(featured.id);
    add(
        l,
        button(
            live ? "Tạm dừng" : "Phát ngay",
            live ? R.drawable.ic_pause : R.drawable.ic_play,
            MINT,
            INK,
            () -> choose(featured, source)),
        W,
        44);
    if (!repo.files.isEmpty()) {
      heading("Trên điện thoại");
      tracks(body, new ArrayList<>(repo.files.subList(0, Math.min(4, repo.files.size()))), false);
    }
    shelves(source);
    heading("Bộ sưu tập AURA");
    HorizontalScrollView horiz = add(body, new HorizontalScrollView(this), F, W);
    horiz.setHorizontalScrollBarEnabled(false);
    LinearLayout cards = add(horiz, row(false), W, W);
    int side = Math.min(174, (int) (width() * .382));
    for (int i = featured.local ? 0 : 1; i < repo.builtins.size(); i++) {
      Song s = repo.builtins.get(i);
      LinearLayout card = add(cards, row(true), side, W);
      ImageView picture = art(card, side, 13);
      picture(picture, s);
      space(card, 9);
      copy(card, s.title, 15, WHITE, true);
      space(card, 4);
      copy(card, s.artist, 13, DIM, false);
      touch(card, "Phát " + s.title, () -> choose(s, repo.builtins));
      space(cards, 13);
    }
    heading("Bản mẫu FLAC");
    ArrayList<Song> loss = new ArrayList<>();
    for (Song s : repo.builtins) if (s.format.equals("FLAC")) loss.add(s);
    tracks(body, loss, false);
  }

  void shelves(List<Song> source) {
    heading("Tuyển tập");
    LinearLayout modes=add(body, row(false), F, 46);
    for (int i=0; i<2; i++) {
      boolean artist = i==1, active = artist == byArtist;
      LinearLayout mode = flex(modes, button(artist ? "Nghệ sĩ" : "Thể loại", 0,
        active ? MINT : CARD, active ? INK : WHITE, () -> {
          if (artist == byArtist) return;
          byArtist = artist;
          repo.pref.edit().putBoolean("byArtist", artist).apply();
          openShelf = null;
          renderBody();
        }));
      if(!active)glass(mode,23);
      mode.setSelected(active);
      mode.getLayoutParams().height=F;
      if (i==0) space(modes, 9);
    }
    Map<String,ArrayList<Song>> groups = new LinkedHashMap<>();
    for (Song t : source) {
      String key = byArtist ? t.artist : Genre.basic(t.genre);
      if (key.trim().isEmpty()) key = "Khác";
      groups.computeIfAbsent(key, name -> new ArrayList<>()).add(t);
    }
    if (openShelf == null || !groups.containsKey(openShelf))
      openShelf = groups.keySet().iterator().next();
    space(body, 12);
    HorizontalScrollView strip = add(body, new HorizontalScrollView(this), F, W);
    strip.setHorizontalScrollBarEnabled(false);
    LinearLayout items = add(strip, row(false), W, W);
    // Bound the initial view count for large imports, but keep all groups accessible.
    int count=0;
    for (String key : groups.keySet()) {
      if (++count>12) {
        String[] labels = groups.keySet().toArray(new String[0]);
        add(items, button("Tất cả", R.drawable.ic_list_music, CARD, WHITE,
          () -> new AlertDialog.Builder(this).setTitle(byArtist ? "Nghệ sĩ" : "Thể loại")
              .setItems(labels, (d,i) -> { openShelf=labels[i]; renderBody(); })
              .setNegativeButton("Đóng",null).show()), W, 56);
        break;
      }
      List<Song> entries = groups.get(key);
      boolean active = key.equals(openShelf);
      LinearLayout box = add(items,row(false),172,65);
      glass(box,18);
      pad(box,10,0,9,0);
      picture(art(box,43,10),entries.get(0));
      space(box,10);
      LinearLayout line=flex(box,row(true));
      copy(line,key,14,active ? MINT : WHITE,true);
      space(line,3);
      copy(line,entries.size()+" bài",12,DIM,false);
      touch(box,"Xem bài hát · "+key, () -> {openShelf=key; renderBody();});
      box.setSelected(active);
      if (active) strip.post(() -> strip.scrollTo(Math.max(0,box.getLeft()-dp(8)),0));
      space(items,10);
    }
    ArrayList<Song> list=groups.get(openShelf);
    long total=0;
    for (Song t:list) total+=t.duration;
    space(body,12);
    LinearLayout section=add(body,row(true),F,W);
    glass(section,20);
    pad(section,12,9,9,8);
    LinearLayout info=add(section,row(false),F,52);
    flex(info,text(openShelf+"  ·  "+time(total),15,WHITE,true));
    Song first=list.get(0);
    boolean live=player!=null && player.playing && player.song.id.equals(first.id);
    icon(info,live ? R.drawable.ic_pause : R.drawable.ic_play,MINT,48,22,
         (live ? "Tạm dừng " : "Phát tuyển tập ")+openShelf,()->choose(first,list));
    tracks(section,list,true);
  }

  void tracks(LinearLayout p, List<Song> list, boolean showMore) {
    int many = Math.min(limit, list.size());
    for (int i = 0; i < many; i++) {
      Song s = list.get(i);
      LinearLayout r = add(p, row(false), F, 68);
      ImageView art = art(r, 50, 9);
      picture(art, s);
      space(r, 12);
      LinearLayout texts = flex(r, row(true));
      boolean live = player != null && player.song.id.equals(s.id) && player.playing;
      copy(texts, s.title, 15, live ? MINT : WHITE, true);
      space(texts, 5);
      copy(texts, s.artist + "  ·  " + s.format, 13, DIM, false);
      add(r, text(time(s.duration), 12, DIM, false), W, W);
      boolean loved = repo.cloud.loved(s);
      icon(
          r,
          loved ? R.drawable.ic_loved : R.drawable.ic_heart,
          loved ? MINT : DIM,
          42,
          19,
          loved ? "Bỏ yêu thích" : "Yêu thích",
          () -> repo.favorite(s));
      touch(
          r,
          (live ? "Tạm dừng " : "Phát ") + s.title,
          () -> {
            choose(s, list);
            if (full != null) collapse();
          });
      if (s.local)
        r.setOnLongClickListener(
            v -> {
              remove(s);
              return true;
            });
    }
    if (showMore && list.size() > many)
      add(
          p,
          button(
              "Xem thêm",
              R.drawable.ic_chevron_down,
              CARD,
              WHITE,
              () -> {
                limit += 40;
                renderBody();
              }),
          F,
          46);
    if (p == body && tab == 1 && list == repo.files && !repo.files.isEmpty()) {
      space(p, 10);
      note(p, "Nhấn giữ tên bài để gỡ khỏi thư viện.");
    }
  }

  void remove(Song s) {
    new AlertDialog.Builder(this)
        .setTitle("Gỡ khỏi thư viện?")
        .setMessage(s.title + "\n\nFile gốc vẫn được giữ trên điện thoại.")
        .setPositiveButton(
            "Gỡ",
            (d, w) -> {
              if (player != null) player.forget(s);
              repo.removeLocal(s);
            })
        .setNegativeButton("Hủy", null)
        .show();
  }

  void choose(Song t, List<Song> queue) {
    keyboard();
    if (player != null) player.choose(t, queue);
  }

  void love() {
    if (player != null) repo.favorite(player.song);
  }

  void picker() {
    Intent i =
        new Intent(Intent.ACTION_OPEN_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("audio/*")
            .putExtra(Intent.EXTRA_LOCAL_ONLY, true)
            .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
    i.addFlags(
        Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
    try {
      startActivityForResult(i, 10);
    } catch (Exception e) {
      hint("Không mở được trình chọn tệp trên máy.");
    }
  }

  @Override
  protected void onActivityResult(int request, int result, Intent data) {
    super.onActivityResult(request, result, data);
    if (request != 10 || result != RESULT_OK || data == null) return;
    ArrayList<Uri> uris = new ArrayList<>();
    if (data.getClipData() != null) {
      for (int n = 0; n < data.getClipData().getItemCount(); n++) {
        Uri u = data.getClipData().getItemAt(n).getUri();
        if (u != null) uris.add(u);
      }
    } else if (data.getData() != null) uris.add(data.getData());
    favorites = false;
    change(1);
    if (!uris.isEmpty()) repo.addFiles(uris, this::hint);
  }

  String timerLabel() {
    if (player == null || player.timerEnd <= 0) return "Hẹn giờ";
    return "Còn "
        + Math.max(1, (player.timerEnd - SystemClock.elapsedRealtime() + 59999) / 60000)
        + " phút";
  }

  void sleep() {
    if (player == null) return;
    final int[] times = {15, 30, 45, 60, 90, 0};
    String[] labels = {"15 phút", "30 phút", "45 phút", "60 phút", "90 phút", "Tắt hẹn giờ"};
    new AlertDialog.Builder(this)
        .setTitle("Hẹn giờ tắt nhạc")
        .setItems(
            labels,
            (d, i) -> {
              if (player != null) {
                player.timer(times[i]);
                hint(times[i] == 0 ? "Đã hủy hẹn giờ" : "Tự dừng sau " + labels[i]);
                if (tab == 2) renderBody();
              }
            })
        .show();
  }

  void queue() {
    if (player == null) return;
    String[] names = new String[player.queue.size()];
    for (int i = 0; i < names.length; i++) {
      Song t = player.queue.get(i);
      names[i] = t.title + "  ·  " + t.artist;
    }
    new AlertDialog.Builder(this)
        .setTitle("Hàng chờ")
        .setSingleChoiceItems(
            names,
            player.index,
            (d, i) -> {
              if (player != null && i < player.queue.size())
                player.choose(player.queue.get(i), player.queue);
              d.dismiss();
            })
        .setNegativeButton("Đóng", null)
        .show();
  }

  void equalizer() {
    if (player == null) return;
    new AlertDialog.Builder(this)
        .setTitle("Bộ chỉnh âm")
        .setSingleChoiceItems(Tone.LABELS, player.tone(), (dialog, idx) -> {
          if (player != null) player.applyTone(idx);
          dialog.dismiss();
        })
        .setNegativeButton("Đóng", null)
        .show();
  }

  void expand() {
    if (player == null || full != null) return;
    keyboard();
    screen.setVisibility(View.GONE);
    full = add(frame, row(true), F, F);
    full.setBackground(
        new GradientDrawable(
            GradientDrawable.Orientation.TOP_BOTTOM,
            light ? new int[] {0xffeeeeee, BG, BG} : new int[] {0xff262626, CARD, BG}));
    LinearLayout cap = add(full, row(false), F, 60);
    pad(cap, 8, 0, 8, 0);
    icon(cap, R.drawable.ic_chevron_down, WHITE, 46, 26, "Thu nhỏ", this::collapse);
    TextView t = flex(cap, text("ĐANG PHÁT", 13, WHITE, true));
    t.setGravity(Gravity.CENTER);
    t.setLetterSpacing(.14f);
    toneButton = icon(cap, R.drawable.ic_audio_lines, WHITE, 46, 22, "Bộ chỉnh âm", this::equalizer);
    ScrollView list = flex(full, new ScrollView(this));
    list.setFillViewport(true);
    list.setVerticalScrollBarEnabled(false);
    LinearLayout fo = add(list, row(true), F, W);
    fo.setGravity(Gravity.CENTER);
    pad(fo, 24, 6, 24, 18);
    int side =
        Math.min(
            width() - 54,
            Math.max(202, Math.min(425, getResources().getConfiguration().screenHeightDp - 428)));
    bigCover = art(fo, side, 21);
    space(fo, 24);
    LinearLayout titleRow = add(fo, row(false), F, W);
    LinearLayout details = flex(titleRow, row(true));
    bigTitle = copy(details, "", 25, WHITE, true);
    bigTitle.setMaxLines(2);
    space(details, 6);
    bigBy = copy(details, "", 16, DIM, false);
    bigLike = icon(titleRow, R.drawable.ic_heart, MINT, 46, 25, "Yêu thích", this::love);
    space(fo, 12);
    bigInfo = copy(fo, "", 13, MINT, true);
    space(fo, 12);
    seek = add(fo, new SeekBar(this), F, 34);
    seek.setMax(1000);
    seek.setProgressTintList(ColorStateList.valueOf(MINT));
    seek.setThumbTintList(ColorStateList.valueOf(MINT));
    pad(seek, 8, 0, 8, 0);
    seek.setOnSeekBarChangeListener(
        new SeekBar.OnSeekBarChangeListener() {
          public void onProgressChanged(SeekBar b, int pos, boolean user) {
            if (user && player != null) now.setText(time(player.duration() * pos / 1000));
          }

          public void onStartTrackingTouch(SeekBar b) {
            dragging = true;
          }

          public void onStopTrackingTouch(SeekBar b) {
            if (player != null) player.seek(player.duration() * b.getProgress() / 1000);
            dragging = false;
          }
        });
    LinearLayout times = add(fo, row(false), F, W);
    now = flex(times, text("0:00", 12, DIM, false));
    end = add(times, text("", 12, DIM, false), W, W);
    space(fo, 13);
    LinearLayout ctrl = add(fo, row(false), F, 74);
    ctrl.setGravity(Gravity.CENTER);
    int buttonSize = width() < 355 ? 43 : 52;
    shuffle =
        icon(ctrl, R.drawable.ic_shuffle, DIM, buttonSize, 22, "Ngẫu nhiên", () -> player.mix());
    icon(
        ctrl,
        R.drawable.ic_skip_back,
        WHITE,
        buttonSize,
        25,
        "Trước",
        () -> player.next(-1, false));
    flex(ctrl, new Space(this));
    bigPlay = icon(ctrl, R.drawable.ic_play, INK, 67, 28, "Phát", () -> player.toggle());
    rounded(bigPlay, MINT, 40);
    flex(ctrl, new Space(this));
    icon(
        ctrl,
        R.drawable.ic_skip_forward,
        WHITE,
        buttonSize,
        25,
        "Tiếp",
        () -> player.next(1, false));
    repeat =
        icon(
            ctrl,
            R.drawable.ic_repeat,
            DIM,
            buttonSize,
            23,
            "Lặp",
            () -> {
              player.cycle();
              hint(new String[] {"Tắt lặp", "Lặp danh sách", "Lặp một bài"}[player.mode]);
            });
    space(fo, 16);
    LinearLayout opts = add(fo, row(false), F, 50);
    opts.setGravity(Gravity.CENTER);
    LinearLayout timer =
        add(opts, button(timerLabel(), R.drawable.ic_moon, CARD, WHITE, this::sleep), W, 44);
    clock = (TextView) timer.getChildAt(1);
    flex(opts, new Space(this));
    add(opts, button("Hàng chờ", R.drawable.ic_list_music, CARD, WHITE, this::queue), W, 44);
    if (android.animation.ValueAnimator.areAnimatorsEnabled()) {
      full.setTranslationY(dp(100));
      full.setAlpha(.35f);
      full.animate().translationY(0f).alpha(1f).setDuration(345)
          .setInterpolator(new android.view.animation.OvershootInterpolator(.75f)).start();
    }
    renderPlayer();
  }

  void collapse() {
    if (full != null) {
      frame.removeView(full);
      full = null;
      screen.setVisibility(View.VISIBLE);
      dragging = false;
    }
  }

  @Override
  public void onBackPressed() {
    if (full != null) collapse();
    else if (search.length() > 0) {
      search.setText("");
      keyboard();
    } else if (tab != 0) change(0);
    else super.onBackPressed();
  }

  void paintLove(ImageView v, boolean yes) {
    v.setImageResource(yes ? R.drawable.ic_loved : R.drawable.ic_heart);
    v.setColorFilter(yes ? MINT : DIM);
    v.setContentDescription(yes ? "Bỏ yêu thích" : "Yêu thích");
  }

  void paintPlay(ImageView v) {
    boolean on = player.playing || player.loading;
    v.setImageResource(on ? R.drawable.ic_pause : R.drawable.ic_play);
    v.setContentDescription(on ? "Tạm dừng" : "Phát");
  }

  void renderPlayer() {
    if (player == null || isDestroyed()) return;
    Song s = player.song;
    boolean fav = repo.cloud.loved(s);
    title.setText(s.title);
    by.setText(player.loading ? "Đang mở bản thu…" : s.artist + "  ·  " + s.format);
    picture(smallCover, s);
    paintLove(smallLike, fav);
    paintPlay(smallPlay);
    if (full != null) {
      picture(bigCover, s);
      toneButton.setColorFilter(player.tone() == 0 ? WHITE : MINT);
      toneButton.setContentDescription("Bộ chỉnh âm · " + Tone.LABELS[player.tone()]);
      bigTitle.setText(s.title);
      bigBy.setText(s.artist);
      bigInfo.setText(
          s.label()
              + "   ·   "
              + (player.tone() == 0 ? (s.local ? "Trên máy" : "Nhạc mẫu") : Tone.LABELS[player.tone()]));
      paintLove(bigLike, fav);
      paintPlay(bigPlay);
      shuffle.setColorFilter(player.shuffle ? MINT : DIM);
      repeat.setColorFilter(player.mode != 0 ? MINT : DIM);
      repeat.setImageResource(player.mode == 2 ? R.drawable.ic_repeat_1 : R.drawable.ic_repeat);
      clock.setText(timerLabel());
    }
    String state = s.id + ":" + player.playing;
    if (!lastState.equals(state)) {
      lastState = state;
      if (!adjusting && tab != 2) renderBody();
    }
    syncProgress();
  }

  static String time(long ms) {
    return String.format(Locale.ROOT, "%d:%02d", ms / 60000, ms / 1000 % 60);
  }

  void syncProgress() {
    if (player == null || dragging) return;
    long pos = player.position(), dur = player.duration();
    int progress = (int) (pos * 1000 / Math.max(1, dur));
    meter.setProgress(progress);
    if (full != null) {
      seek.setProgress(progress);
      now.setText(time(pos));
      end.setText(time(dur));
      clock.setText(timerLabel());
    }
  }
}
