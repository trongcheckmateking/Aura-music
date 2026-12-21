package vn.aura.music.player;

public final class SourceTest {
  static void check(boolean b){if(!b)throw new AssertionError();}
  public static void main(String[] args){
    for(Source pick:Source.PICKS){
      Source parsed=Source.parse(pick.page());
      check(parsed.youtube==pick.youtube && parsed.id.equals(pick.id));
      check(parsed.embed(false).startsWith(pick.youtube?"https://www.youtube-nocookie.com/embed/":"https://widgets.jamendo.com/v3/track/"));
    }
    check(Source.parse("https://youtu.be/yKNxeF4KMsY?si=tracking").page().endsWith("=yKNxeF4KMsY"));
    check(Source.parse("https://www.jamendo.com/en/track/1451048/pandora").id.equals("1451048"));
    check(Source.parse("https://jamen.do/t/1848357").embed(true).endsWith("theme=light"));
    for(String value:new String[]{"https://youtu.be/yKNxeF4KMsY/x","http://youtu.be/yKNxeF4KMsY",
        "https://a@youtu.be/yKNxeF4KMsY","https://youtube.com.example.org/watch?v=yKNxeF4KMsY",
        "https://jamendo.com/track/1234567890123","https://jamendo.com/track/0","https://youtu.be/a%22b",
        "file:///etc","data:text/html,hi","javascript:alert('hello')","xin chào","https://jamendo.com/track/12x"})
      check(Source.parse(value)==null);
    check(Genre.basic("V-pop").equals("Pop") && Genre.basic("Rap Việt").equals("Hip-hop"));
    check(Genre.basic("other subgenre").equals("Khác") && Genre.basic("Indie").equals("Indie"));
    System.out.println("PASS native sources, verified links, fixed official player hosts and basic genres");
  }
}
