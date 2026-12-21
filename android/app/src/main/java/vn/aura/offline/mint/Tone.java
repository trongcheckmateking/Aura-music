package vn.aura.offline.mint;

/** Device-provided band centers are in millihertz. Presets only attenuate. */
final class Tone {
  static final String[] LABELS = {"Nguyên bản · Tắt EQ", "Bass ấm", "Giọng hát", "Sáng rõ", "Êm dịu"};
  private static final int[] HZ = {60, 250, 1000, 4000, 12000};
  private static final int[][] CURVE = {
    {0, 0, 0, 0, 0},
    {0, -100, -380, -340, -320},
    {-420, -260, -90, 0, -170},
    {-300, -260, -200, -80, 0},
    {-50, 0, -90, -260, -380}
  };

  static int preset(int n) { return n > 0 && n < LABELS.length ? n : 0; }

  static short level(int n, int milliHz, int min, int max) {
    int[] gains = CURVE[preset(n)];
    double hz = Math.max(1.0, milliHz / 1000.0);
    int target = gains[0];
    for (int i = 1; i < HZ.length && hz > HZ[i - 1]; i++) {
      double t = Math.min(1, Math.log(hz / HZ[i - 1]) / Math.log((double)HZ[i] / HZ[i - 1]));
      target = (int)Math.round(gains[i - 1] + t * (gains[i] - gains[i - 1]));
    }
    return (short)Math.max(min, Math.min(max, target));
  }
}
