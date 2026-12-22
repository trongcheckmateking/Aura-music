package vn.aura.music.player;

import android.app.Application;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.*;
import android.provider.OpenableColumns;
import android.util.LruCache;
import java.io.*;
import java.text.Normalizer;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

final class Song {
  final String id, title, artist, genre, format, source, cover, detail;
  final long duration;
  final boolean local, bundled;

  final String origin,album,record;
  final long bytes;
  final boolean offline;
  Song(JSONObject o) { this(o,""); }
  Song(JSONObject o,String origin) {
    this.origin=origin;
    album=o.isNull("album")?o.optString("title"):o.optString("album");
    bytes=o.optLong("bytes",0);
    offline=!origin.isEmpty()&&o.optInt("offline",0)==1;
    try{record=new JSONObject(o.toString()).put("origin",origin).toString();}
    catch(JSONException ex){throw new IllegalArgumentException(ex);}
    id = o.optString("id");
    title = o.optString("title");
    artist = o.optString("name");
    genre = o.optString("genre");
    format = o.optString("format");
    source = o.optString("source");
    detail = o.optString("detail");
    cover = o.optString("cover", "");
    duration = Math.round(o.optDouble("duration", 0) * 1000);
    local = id.startsWith("local:");
    bundled = id.startsWith("aura-");
  }

  String label() {
    return format + (detail.isEmpty() ? "" : "  ·  " + detail);
  }

  String fallback() {
    return "music/cover-" + ((id.hashCode() & Integer.MAX_VALUE) % 9) + ".webp";
  }
}

public final class Collection extends Application {
  static String fold(String t) {
    return Normalizer.normalize(t.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
        .replaceAll("\\p{M}+", "")
        .replaceAll("[^\\p{L}\\p{N}]+", " ")
        .trim();
  }

  final ArrayList<Song> builtins = new ArrayList<>(),
      files = new ArrayList<>();
  final HashSet<String> hearts = new HashSet<>();
  final ExecutorService io = Executors.newFixedThreadPool(3);
  final Handler main = new Handler(Looper.getMainLooper());
  final LruCache<String, Bitmap> pictures =
      new LruCache<String, Bitmap>(10 * 1024 * 1024) {
        protected int sizeOf(String k, Bitmap b) {
          return b.getByteCount();
        }
      };
  Cloud cloud;
  Offline downloads;
  SharedPreferences pref;
  JSONArray personal;
  Runnable changed;

  @Override
  public void onCreate() {
    super.onCreate();
    pref = getSharedPreferences("aura", MODE_PRIVATE);
    downloads=new Offline(this);
    cloud=new Cloud(this);
    try {
      JSONArray j =
          new JSONArray(new String(read(getAssets().open("collection.json"), 65536), "UTF-8"));
      for (int i = 0; i < j.length(); i++) builtins.add(new Song(j.getJSONObject(i)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
    hearts.addAll(pref.getStringSet("hearts", Collections.emptySet()));
    try {
      personal = new JSONArray(pref.getString("files", "[]"));
      for (int i = 0; i < personal.length(); i++) files.add(new Song(personal.getJSONObject(i)));
    } catch (Exception e) {
      personal = new JSONArray();
    }
  }

  void notifyUI() {
    if (changed != null) changed.run();
  }

  void favorite(Song t) {
    if(cloud.owns(t)){cloud.favorite(t);return;}
    if (!hearts.remove(t.id)) hearts.add(t.id);
    pref.edit().putStringSet("hearts", new HashSet<>(hearts)).apply();
    notifyUI();
  }

  ArrayList<Song> all() {
    ArrayList<Song> out = new ArrayList<>(files);
    out.addAll(builtins);
    return out;
  }

  static byte[] read(InputStream stream, int limit) throws IOException {
    try (InputStream in = stream;
        ByteArrayOutputStream out = new ByteArrayOutputStream()) {
      byte[] buf = new byte[16384];
      int n;
      while ((n = in.read(buf)) != -1) {
        if (out.size() + n > limit) throw new IOException();
        out.write(buf, 0, n);
      }
      return out.toByteArray();
    }
  }

  interface Feedback {
    void show(String text);
  }

  // Scale the embedded cover before decoding so that large FLAC booklets do not fill the heap.
  Bitmap embedded(Song s) {
    MediaMetadataRetriever r = new MediaMetadataRetriever();
    try {
      Uri uri = Uri.parse(s.source);
      if (!"content".equals(uri.getScheme())) return null;
      r.setDataSource(this, uri);
      byte[] bytes = r.getEmbeddedPicture();
      if (bytes == null || bytes.length > 6 * 1024 * 1024) return null;
      BitmapFactory.Options spec = new BitmapFactory.Options();
      spec.inJustDecodeBounds = true;
      BitmapFactory.decodeByteArray(bytes, 0, bytes.length, spec);
      if (spec.outWidth <= 0 || spec.outHeight <= 0) return null;
      spec.inSampleSize = 1;
      while (Math.max(spec.outWidth, spec.outHeight) / spec.inSampleSize > 640) spec.inSampleSize *= 2;
      spec.inJustDecodeBounds = false;
      return BitmapFactory.decodeByteArray(bytes, 0, bytes.length, spec);
    } catch (Exception ignored) {
      return null;
    } finally {
      try { r.release(); } catch (Exception ignored) {}
    }
  }

  Bitmap picture(Song s) {
    String key = s == null ? "hero" : s.id;
    Bitmap b = pictures.get(key);
    if (b != null) return b;
    if (s != null && s.local) b = embedded(s);
    String path = s == null ? "highlands.webp" : s.bundled ? s.cover.substring(1) : s.fallback();
    if (b == null)
      try (InputStream in = getAssets().open(path)) {
        BitmapFactory.Options opts = new BitmapFactory.Options();
        if (s == null) opts.inSampleSize = 2;
        b = BitmapFactory.decodeStream(in, null, opts);
      } catch (Exception ignored) {
      }
    if (b != null) pictures.put(key, b);
    return b;
  }

  void addFiles(ArrayList<Uri> uris, Feedback cb) {
    io.execute(
        () -> {
          ArrayList<JSONObject> entries = new ArrayList<>();
          for (Uri uri : new LinkedHashSet<>(uris)) {
            if (!"content".equals(uri.getScheme())) continue;
            MediaMetadataRetriever mm = new MediaMetadataRetriever();
            try {
              mm.setDataSource(this, uri);
              String title = mm.extractMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE),
                  by = mm.extractMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST),
                  genre = mm.extractMetadata(MediaMetadataRetriever.METADATA_KEY_GENRE);
              String filename = "Nhạc cá nhân";
              try (Cursor c =
                  getContentResolver()
                      .query(uri, new String[] {OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst() && c.getString(0) != null)
                  filename = c.getString(0);
              }
              String ext =
                  filename.contains(".")
                      ? filename.substring(filename.lastIndexOf('.') + 1).toUpperCase(Locale.ROOT)
                      : "AUDIO";
              if (title == null || title.trim().isEmpty())
                title = filename.replaceFirst("\\.[^.]+$", "");
              if (by == null || by.trim().isEmpty()) by = "Nhạc trên máy";
              long ms =
                  Long.parseLong(mm.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
              if (ms <= 0) continue;
              JSONObject o =
                  new JSONObject()
                      .put("id", "local:" + uri.toString())
                      .put("title", title)
                      .put("source", uri.toString())
                      .put("name", by)
                      .put("duration", ms / 1000.0)
                      .put("genre", genre == null || genre.trim().isEmpty() ? "Khác" : genre.trim())
                      .put("format", ext.length() > 6 ? "AUDIO" : ext);
              getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
              entries.add(o);
            } catch (Exception ignored) {
            } finally {
              try {
                mm.release();
              } catch (Exception ignored) {
              }
            }
          }
          main.post(
              () -> {
                int before = files.size();
                for (JSONObject o : entries) {
                  Song s = new Song(o);
                  boolean duplicate = false;
                  for (Song f : files) if (s.id.equals(f.id)) duplicate = true;
                  if (!duplicate) {
                    files.add(s);
                    personal.put(o);
                  }
                }
                pref.edit().putString("files", personal.toString()).apply();
                notifyUI();
                int n = files.size() - before;
                cb.show(
                    n > 0
                        ? "Đã thêm " + n + " bài vào thư viện trên máy."
                        : entries.isEmpty()
                            ? "Không đọc được nhạc. Hãy chọn tệp âm thanh lưu trên máy."
                            : "Bài đã có trong thư viện.");
              });
        });
  }

  void removeLocal(Song s) {
    for (int i = files.size() - 1; i >= 0; i--)
      if (s.id.equals(files.get(i).id)) {
        files.remove(i);
        personal.remove(i);
      }
    pictures.remove(s.id);
    hearts.remove(s.id);
    pref.edit()
        .putString("files", personal.toString())
        .putStringSet("hearts", new HashSet<>(hearts))
        .apply();
    try {
      getContentResolver()
          .releasePersistableUriPermission(
              Uri.parse(s.source), Intent.FLAG_GRANT_READ_URI_PERMISSION);
    } catch (Exception ignored) {
    }
    notifyUI();
  }
}
