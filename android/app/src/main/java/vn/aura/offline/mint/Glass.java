package vn.aura.offline.mint;

/** Slider endpoints, scroll hysteresis and tab hit testing, independent of the display density. */
final class Glass {
  static int clamp(int percent) {
    return Math.min(100, Math.max(0, percent));
  }
  static int opacity(int value) {
    return 249 - (clamp(value)*72+50)/100;
  }
  static int edge(int value) {
    return 39 + (clamp(value)*75+50)/100;
  }
  static int target(float x, int width) {
    return Math.max(0, Math.min(2, (int)(3*x/Math.max(width,1))));
  }
  int anchor;
  boolean folded;
  boolean scroll(int y, int previous, int threshold, boolean pin) {
    if (pin || y <= threshold) { anchor=y; folded=false; }
    else if (folded) {
      anchor = Math.max(previous, anchor);
      if (anchor-y >= threshold) { folded=false; anchor=y; }
    } else {
      anchor = Math.min(previous, anchor);
      if (y-anchor >= threshold) { folded=true; anchor=y; }
    }
    return folded;
  }
}
