package vn.aura.music.player;

import android.app.*;
import android.content.*;
import android.content.res.AssetFileDescriptor;
import android.graphics.Bitmap;
import android.media.*;
import android.media.audiofx.Equalizer;
import android.media.session.*;
import android.net.Uri;
import android.os.*;
import android.widget.Toast;
import java.util.*;

public final class Playback extends Service {
  final class Access extends Binder {
    Playback service() {
      return Playback.this;
    }
  }

  final Access token = new Access();
  final Handler h = new Handler(Looper.getMainLooper());
  static final String CHANNEL = "aura_music";
  static final int ID = 170;
  MediaPlayer engine;
  Equalizer eq;
  MediaSession session;
  AudioManager manager;
  AudioFocusRequest focus;
  AudioAttributes attrs;
  Runnable observer;
  Collection repo;
  Song song;
  List<Song> queue = new ArrayList<>();
  int index, mode;
  long timerEnd;
  boolean shuffle, ready, playing, loading, resumeOnFocus, started;
  Bitmap artwork;
  final Runnable snooze =
      () -> {
        timerEnd = 0;
        pause();
      };
  final BroadcastReceiver unplug =
      new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
          if (playing || loading) pause();
        }
      };

  @Override
  public IBinder onBind(Intent i) {
    return token;
  }

  @Override
  public void onCreate() {
    super.onCreate();
    repo = (Collection) getApplication();
    getSystemService(NotificationManager.class)
        .createNotificationChannel(
            new NotificationChannel(
                CHANNEL, "Trình phát AURA", NotificationManager.IMPORTANCE_LOW));
    manager = getSystemService(AudioManager.class);
    attrs =
        new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build();
    focus =
        new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener(
                change -> {
                  if (change == AudioManager.AUDIOFOCUS_LOSS) {
                    pause();
                  } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
                    boolean was = playing || loading;
                    pauseInternal(false);
                    resumeOnFocus = was;
                  } else if (change == AudioManager.AUDIOFOCUS_GAIN) {
                    if (engine != null) engine.setVolume(1, 1);
                    if (resumeOnFocus) {
                      resumeOnFocus = false;
                      play();
                    }
                  } else if (change == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK
                      && engine != null) engine.setVolume(.22f, .22f);
                },
                h)
            .build();
    session = new MediaSession(this, "AURA");
    session.setCallback(
        new MediaSession.Callback() {
          public void onPlay() {
            play();
          }

          public void onPause() {
            pause();
          }

          public void onSkipToNext() {
            next(1, false);
          }

          public void onSkipToPrevious() {
            next(-1, false);
          }

          public void onStop() {
            stopPlayback();
          }

          public void onSeekTo(long pos) {
            seek(pos);
          }
        });
    IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
    if (Build.VERSION.SDK_INT >= 33)
      registerReceiver(unplug, filter, Context.RECEIVER_NOT_EXPORTED);
    else registerReceiver(unplug, filter);
    queue.addAll(repo.builtins);
    String last = repo.pref.getString("last", "");
    for (Song t : repo.files)
      if (last.equals(t.id)) {
        queue.clear();
        queue.addAll(repo.files);
        break;
      }
    for (int i = 0; i < queue.size(); i++) if (queue.get(i).id.equals(last)) index = i;
    song = queue.get(index);
    mode = repo.pref.getInt("repeat", 0);
    shuffle = repo.pref.getBoolean("shuffle", false);
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String a = intent == null ? "" : intent.getAction();
    if ("resume".equals(a)) play();
    else if ("pause".equals(a)) pause();
    else if ("prev".equals(a)) next(-1, false);
    else if ("next".equals(a)) next(1, false);
    else if ("stop".equals(a)) stopPlayback();
    return START_NOT_STICKY;
  }

  void choose(Song t, List<Song> list) {
    queue = new ArrayList<>(list);
    if (queue.isEmpty()) queue.add(t);
    index = 0;
    for (int i = 0; i < queue.size(); i++)
      if (t.id.equals(queue.get(i).id)) {
        index = i;
        break;
      }
    if (song.id.equals(t.id) && (ready || loading)) {
      toggle();
      return;
    }
    begin(t);
  }

  long initialSeek;
  final Runnable checkpoint=new Runnable(){
    public void run(){
      if(playing){repo.cloud.save(song,position());h.postDelayed(this,15000);}
    }
  };
  void resumeSong(Song t,long offset){
    queue=new ArrayList<>();queue.add(t);index=0;begin(t,offset);
  }
  void begin(Song t){begin(t,0);}
  void begin(Song t,long offset) {
    releaseEngine();
    song = t;
    initialSeek=offset;
    artwork = null;
    repo.pref.edit().putString("last", t.id).apply();
    play();
  }

  void play() {
    if (playing || loading) return;
    resumeOnFocus = false;
    loading = true;
    if (artwork == null) {
      Song target = song;
      repo.io.execute(() -> {
        Bitmap picture = repo.picture(target);
        if (picture == null) return;
        int side = Math.max(picture.getWidth(), picture.getHeight());
        Bitmap small = side <= 320 ? picture : Bitmap.createScaledBitmap(picture,
            Math.max(1, picture.getWidth() * 320 / side),
            Math.max(1, picture.getHeight() * 320 / side), true);
        h.post(() -> {
          if (song == target && started) { artwork = small; update(); }
        });
      });
    }
    try {
      if (!started) {
        startForegroundService(new Intent(this, Playback.class).setAction("begin"));
        started = true;
      }
      session.setActive(true);
      update();
      if (manager.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
        fail("Thiết bị đang dùng âm thanh cho tác vụ khác.");
        return;
      }
      if (ready && engine != null) {
        startReady();
        return;
      }
      MediaPlayer m = new MediaPlayer();
      engine = m;
      m.setAudioAttributes(attrs);
      m.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
      m.setOnPreparedListener(
          p -> {
            if (engine == p) {
              ready = true;
              if(initialSeek>0){seek(initialSeek);initialSeek=0;}
              applyTone(tone());
              startReady();
            }
          });
      m.setOnSeekCompleteListener(p -> {
        if (engine == p && started) publishState();
      });
      m.setOnCompletionListener(
          p -> {
            if (engine == p && playing) next(1, true);
          });
      m.setOnErrorListener(
          (p, a, b) -> {
            if (engine == p)
              fail(
                  song.local
                      ? "Không đọc được tệp. Hãy chọn lại trong Thư viện."
                      : "Không phát được bài này. Hãy chọn tệp âm thanh khác.");
            return true;
          });
      // Only a granted document, bundled asset or validated public AURA stream.
      if (song.local) {
        Uri file = Uri.parse(song.source);
        if (!"content".equals(file.getScheme())) throw new IllegalArgumentException();
        try (AssetFileDescriptor fd = getContentResolver().openAssetFileDescriptor(file, "r")) {
          if (fd == null) throw new IllegalArgumentException();
          m.setDataSource(fd);
        }
      } else if (song.bundled && song.source.startsWith("/music/")) {
        try (AssetFileDescriptor fd = getAssets().openFd(song.source.substring(1))) {
          m.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
        }
      } else if(!song.origin.isEmpty()){
        if(repo.downloads.saved(song)){
          try(java.io.FileInputStream cached=new java.io.FileInputStream(repo.downloads.audio(song))){
            m.setDataSource(cached.getFD());
          }
        }else m.setDataSource(repo.cloud.stream(song));
      } else throw new IllegalArgumentException();
      m.prepareAsync();
    } catch (Exception ex) {
      fail("Không mở được bản thu. Hãy chọn bài khác hoặc thử lại.");
    }
  }

  void startReady() {
    try {
      engine.setVolume(1, 1);
      engine.start();
      h.removeCallbacks(checkpoint);h.postDelayed(checkpoint,15000);
      loading = false;
      playing = true;
      update();
    } catch (Exception e) {
      fail("Thiết bị chưa phát được định dạng này.");
    }
  }

  void next(int delta, boolean completed) {
    if (queue.isEmpty()) return;
    if (!completed && delta < 0 && position() > 3500) {
      seek(0);
      return;
    }
    if (completed && mode == 2) {
      seek(0);
      engine.start();
      h.removeCallbacks(checkpoint);h.postDelayed(checkpoint,15000);
      return;
    }
    if (completed && !shuffle && mode == 0 && index == queue.size() - 1) {
      pause();
      seek(0);
      return;
    }
    if (shuffle && queue.size() > 1) delta = 1 + new Random().nextInt(queue.size() - 1);
    index = (index + delta + queue.size()) % queue.size();
    begin(queue.get(index));
  }

  void toggle() {
    if (playing || loading) pause();
    else play();
  }

  void pause() {
    pauseInternal(true);
  }

  void pauseInternal(boolean abandon) {
    h.removeCallbacks(checkpoint);
    if(playing)repo.cloud.save(song,position());
    resumeOnFocus = false;
    if (loading) releaseEngine();
    else if (ready && playing) {
      try {
        engine.pause();
      } catch (Exception ignored) {
      }
    }
    playing = false;
    if (abandon) manager.abandonAudioFocusRequest(focus);
    update();
  }

  long position() {
    try {
      return ready ? Math.max(0, engine.getCurrentPosition()) : 0;
    } catch (Exception e) {
      return 0;
    }
  }

  long duration() {
    try {
      if (ready && engine.getDuration() > 0) return engine.getDuration();
    } catch (Exception ignored) {
    }
    return song.duration;
  }

  void seek(long t) {
    if (ready) {
      engine.seekTo(Math.max(0, Math.min(t, duration())), MediaPlayer.SEEK_CLOSEST_SYNC);
      publishState();
    }
  }

  void timer(int minutes) {
    h.removeCallbacks(snooze);
    timerEnd = minutes > 0 ? SystemClock.elapsedRealtime() + minutes * 60000L : 0;
    if (minutes > 0) h.postDelayed(snooze, minutes * 60000L);
    changed();
  }

  void mix() {
    shuffle = !shuffle;
    repo.pref.edit().putBoolean("shuffle", shuffle).apply();
    changed();
  }

  void cycle() {
    mode = (mode + 1) % 3;
    repo.pref.edit().putInt("repeat", mode).apply();
    changed();
  }

  void forget(Song t) {
    if (song.id.equals(t.id)) {
      stopPlayback();
      queue = new ArrayList<>(repo.builtins);
      index = 0;
      song = queue.get(0);
      artwork = null;
      repo.pref.edit().remove("last").apply();
    } else {
      queue.removeIf(s -> s.id.equals(t.id));
      for (int i = 0; i < queue.size(); i++) if (queue.get(i).id.equals(song.id)) index = i;
    }
    changed();
  }

  void changed() {
    if (observer != null) observer.run();
  }

  void fail(String msg) {
    stopPlayback();
    Toast.makeText(this, msg, Toast.LENGTH_LONG).show();
  }

  int tone() {
    return Tone.preset(repo.pref.getInt("tone", 0));
  }

  void releaseTone() {
    if (eq == null) return;
    try { eq.release(); } catch (RuntimeException ignored) {}
    eq = null;
  }

  void applyTone(int selected) {
    int preset = Tone.preset(selected);
    releaseTone();
    if (preset != 0 && engine != null && ready) {
      try {
        int id = engine.getAudioSessionId();
        if (id <= 0) throw new IllegalStateException();
        eq = new Equalizer(0, id);
        short[] range = eq.getBandLevelRange();
        short count = eq.getNumberOfBands();
        if (count <= 0 || !eq.hasControl()) throw new IllegalStateException();
        for (short i = 0; i < count; i++) {
          eq.setBandLevel(i, Tone.level(preset, eq.getCenterFreq(i), range[0], range[1]));
        }
        if (eq.setEnabled(true) != Equalizer.SUCCESS) throw new IllegalStateException();
      } catch (RuntimeException ex) {
        releaseTone();
        preset = 0;
        Toast.makeText(this, "Thiết bị hiện chưa hỗ trợ EQ. AURA giữ âm thanh gốc.", Toast.LENGTH_LONG).show();
      }
    }
    if (tone() != preset) repo.pref.edit().putInt("tone", preset).apply();
    changed();
  }

  void releaseEngine() {
    h.removeCallbacks(checkpoint);
    if(playing)repo.cloud.save(song,position());
    releaseTone();
    MediaPlayer p = engine;
    engine = null;
    ready = playing = loading = false;
    if (p != null) {
      p.setOnErrorListener(null);
      p.setOnCompletionListener(null);
      p.setOnPreparedListener(null);
      p.release();
    }
  }

  void stopPlayback() {
    releaseEngine();
    resumeOnFocus = false;
    manager.abandonAudioFocusRequest(focus);
    session.setActive(false);
    started = false;
    stopForeground(STOP_FOREGROUND_REMOVE);
    stopSelf();
    timer(0);
  }

  PendingIntent action(String a) {
    return PendingIntent.getService(
        this,
        0,
        new Intent(this, Playback.class).setAction(a),
        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  Notification.Action item(int icon, String text, String op) {
    return new Notification.Action.Builder(
            android.graphics.drawable.Icon.createWithResource(this, icon), text, action(op))
        .build();
  }

  void publishState() {
    long controls =
        PlaybackState.ACTION_PLAY
            | PlaybackState.ACTION_PAUSE
            | PlaybackState.ACTION_PLAY_PAUSE
            | PlaybackState.ACTION_STOP
            | PlaybackState.ACTION_SKIP_TO_NEXT
            | PlaybackState.ACTION_SKIP_TO_PREVIOUS
            | PlaybackState.ACTION_SEEK_TO;
    int state =
        loading
            ? PlaybackState.STATE_BUFFERING
            : playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED;
    session.setPlaybackState(
        new PlaybackState.Builder()
            .setActions(controls)
            .setState(state, position(), playing ? 1f : 0f)
            .build());
  }

  void update() {
    if (started) {
      publishState();
      MediaMetadata.Builder meta =
          new MediaMetadata.Builder()
              .putString(MediaMetadata.METADATA_KEY_TITLE, song.title)
              .putString(MediaMetadata.METADATA_KEY_ARTIST, song.artist)
              .putLong(MediaMetadata.METADATA_KEY_DURATION, duration());
      if (artwork != null) meta.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
      session.setMetadata(meta.build());
      PendingIntent open =
          PendingIntent.getActivity(
              this,
              0,
              new Intent(this, MainActivity.class)
                  .setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
              PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
      session.setSessionActivity(open);
      Notification.Builder b =
          new Notification.Builder(this, CHANNEL)
              .setContentTitle(song.title)
              .setContentText(song.artist)
              .setContentIntent(open)
              .setSmallIcon(R.drawable.aura_brand)
              .setOnlyAlertOnce(true)
              .setShowWhen(false)
              .setColor(0xff98f3bb)
              .setCategory(Notification.CATEGORY_TRANSPORT)
              .setVisibility(Notification.VISIBILITY_PUBLIC)
              .setOngoing(playing || loading)
              .setStyle(
                  new Notification.MediaStyle()
                      .setMediaSession(session.getSessionToken())
                      .setShowActionsInCompactView(0, 1, 2))
              .addAction(item(R.drawable.ic_skip_back, "Bài trước", "prev"))
              .addAction(
                  playing || loading
                      ? item(R.drawable.ic_pause, "Tạm dừng", "pause")
                      : item(R.drawable.ic_play, "Phát", "resume"))
              .addAction(item(R.drawable.ic_skip_forward, "Bài tiếp", "next"))
              .addAction(item(R.drawable.ic_x, "Dừng", "stop"))
              .setDeleteIntent(action("stop"));
      if (artwork != null) b.setLargeIcon(artwork);
      if (playing || loading) startForeground(ID, b.build());
      else {
        stopForeground(STOP_FOREGROUND_DETACH);
        getSystemService(NotificationManager.class).notify(ID, b.build());
      }
    }
    changed();
  }

  @Override
  public void onDestroy() {
    started = false;
    h.removeCallbacksAndMessages(null);
    releaseEngine();
    unregisterReceiver(unplug);
    manager.abandonAudioFocusRequest(focus);
    session.release();
    getSystemService(NotificationManager.class).cancel(ID);
    super.onDestroy();
  }
}
