package vn.aura.music.player;
public final class GlassTest {
  static void check(boolean ok) { if (!ok) throw new AssertionError(); }
  public static void main(String[] args) {
    for (int i=-5; i<=105; i++) {
      check(Glass.opacity(i)>=22 && Glass.opacity(i)<=235);
      check(Glass.opacity(i+1)<=Glass.opacity(i) && Glass.edge(i+1)>=Glass.edge(i));
    }
    check(Glass.opacity(0)>Glass.opacity(100) && Glass.edge(100)>Glass.edge(0));
    check(Glass.opacity(100)==22 && Glass.opacity(90)<40 && Glass.opacity(0)==235);
    check(Glass.labelAlpha(5,40,690,14)==.12f);
    check(Glass.labelAlpha(760,40,690,14)==.12f);
    check(Glass.labelAlpha(60,40,690,14)==1f);
    for(int y=665;y<730;y++){
      check(Glass.labelAlpha(y,40,690,14)>=Glass.labelAlpha(y+1,40,690,14));
    }
    Glass g=new Glass();
    check(!g.scroll(12,0,20,false));
    check(g.scroll(54,12,20,false));
    check(g.scroll(51,54,20,false));
    check(!g.scroll(28,51,20,false));
    check(!g.scroll(88,28,20,true));
    check(g.scroll(129,88,20,false));
    check(!g.scroll(0,129,20,false));
    for(int x=-20; x<350; x++) check(Glass.target(x,330)==(x<110?0:x<220?1:2));
    System.out.println("PASS glass endpoints, three tabs, scroll direction, jitter and search focus");
  }
}
