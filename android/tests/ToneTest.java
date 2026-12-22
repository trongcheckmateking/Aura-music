package vn.aura.music.player;

public class ToneTest {
  public static void main(String[] args) {
    for (int n = -1; n <= Tone.LABELS.length; n++) {
      for (int f = 0; f <= 24000000; f += 5000) {
        int v = Tone.level(n, f, -300, 600);
        if (v < -300 || v > 0 || (Tone.preset(n) == 0 && v != 0)) throw new AssertionError();
      }
    }
    if (Tone.level(1, 60000, -600, 600) != 0
        || Tone.level(1, 1000000, -600, 600) != -380
        || Tone.level(2, 4000000, -600, 600) != 0
        || Tone.level(3, 12000000, -600, 600) != 0
        || Tone.level(4, 12000000, -600, 600) != -380) throw new AssertionError();
    System.out.println("PASS EQ bypass, device ranges, frequency units and 4 presets");
  }
}
