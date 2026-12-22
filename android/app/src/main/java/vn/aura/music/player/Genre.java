package vn.aura.music.player;

import java.util.Locale;

// Keep imported tags on the songs, with a short, consistent set of display groups.
final class Genre {
  static String basic(String genre) {
    switch (genre.trim().toLowerCase(Locale.ROOT)) {
      case "lofi": case "lo-fi": case "lo fi": return "Lo-fi";
      case "vpop": case "v-pop": case "pop": return "Pop";
      case "rock": case "alternative rock": return "Rock";
      case "rap": case "rap việt": case "hip hop": case "hip-hop": return "Hip-hop";
      case "edm": case "electronic": case "dance": return "Electronic";
      case "jazz": return "Jazz";
      case "indie": return "Indie";
      case "ambient": return "Ambient";
      case "bolero": return "Bolero";
      case "r&b": case "rnb": return "R&B";
      case "acoustic": return "Acoustic";
      default: return "Khác";
    }
  }
}
