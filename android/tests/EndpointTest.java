package vn.aura.music.player;

public class EndpointTest {
  public static void main(String[] args){
    String pin="12345678123456781234567812345678";
    Endpoint e=new Endpoint("AURA1|https://AURA.example.com|"+pin);
    if(!"https://aura.example.com".equals(e.origin)||!e.code.equals(pin))throw new AssertionError();
    for(String bad:new String[]{"http://aura.example.com","https://u@aura.example.com","https://127.0.0.1",
         "https://aura.example.com/a","AURA1|https://aura.example.com|secret","https://aura.example.com?x=y",
         "https://aura.example.com:8888","https://aura.example.com#secret","https://localhost"}){
      try{new Endpoint(bad);throw new AssertionError(bad);}catch(IllegalArgumentException expected){}
    }
    if(Endpoint.track("../x")||Endpoint.track("local:test")||!Endpoint.track("ef74f667-cc84-4f08-945e-44505a355b53"))throw new AssertionError();
    System.out.println("PASS HTTPS origin, pairing format, stream IDs");
  }
}
