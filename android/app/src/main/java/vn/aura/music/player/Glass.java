package vn.aura.music.player;

/** Slider endpoints, scroll hysteresis and tab hit testing, independent of the display density. */
final class Glass {
  static int clamp(int percent) {
    return Math.min(100, Math.max(0, percent));
  }
  static int opacity(int value) {
    int p=100-clamp(value);
    return 22 + (p*(113+p)+50)/100;
  }
  static int edge(int value) {
    return 30 + (clamp(value)*68+50)/100;
  }
  // Only attenuate labels that are passing underneath fixed playback controls.
  static float labelAlpha(int center,int top,int bottom,int feather) {
    int distance=Math.min(center-top,bottom-center);
    float u=Math.max(0f,Math.min(1f,(distance+feather)/(float)(2*feather)));
    return .12f+.88f*u*u*(3f-2f*u);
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
