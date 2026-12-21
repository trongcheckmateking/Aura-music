import assert from "node:assert/strict";
import {test} from "node:test";
import {parseSourceLink,providerPage,embedLink,externalSearch,localPicks,picks} from "../lib/sources.ts";

test("curated picks are searchable by non-accented title and artist, never local media",()=>{
  assert.equal(localPicks("youtube","buoc qua mua")[0].artist,"Vũ.");
  assert.equal(localPicks("jamendo","manana fankel")[0].id,"1848357");
  assert.deepEqual(localPicks("youtube","fankel"),[]);
  for(const track of Object.values(picks).flat()){
    assert.equal(parseSourceLink(providerPage(track)).id,track.id);
    assert.ok(!track.source && !track.stream && !track.bytes && !track.published);
  }
});
test("shared links generate only official embed origins, never tracking or nested parameters",()=>{
  const id="n6Pnzi6r9NU";
  for(const url of ["youtu.be/"+id+"?si=secret","https://music.youtube.com/watch?v="+id+"&list=private",
    "https://www.youtube.com/shorts/"+id,"https://www.youtube-nocookie.com/embed/"+id,
    "https://m.youtube.com/watch?v="+id]){
    assert.equal(embedLink(parseSourceLink(url)),"https://www.youtube-nocookie.com/embed/"+id+"?playsinline=1&autoplay=0");
  }
  const playlist=parseSourceLink("https://www.youtube.com/playlist?list=PL1234567890-A");
  assert.ok(embedLink(playlist).includes("videoseries?list=PL1234567890-A"));
  for(const u of ["https://www.jamendo.com/en/track/1848357/example","jamen.do/t/1848357","https://www.jamendo.com/track/1848357?private=1"]){
    assert.equal(providerPage(parseSourceLink(u)),"https://www.jamendo.com/track/1848357");
  }
  assert.match(embedLink(parseSourceLink("https://www.jamendo.com/album/1234/album")),/^https:\/\/widgets\.jamendo\.com\/v3\/album\/1234\?/);
  for(const v of ["https://youtube.com.evil.test/watch?v="+id,"javascript:alert(1)","file:///music",
    "https://a@youtube.com/watch?v="+id,"https://evil.test/?v="+id,"https://youtu.be/"+id+"/more",
    "https://www.jamendo.com/track/0","https://jamendo.com:81/track/2","https://www.youtube.com/watch?v=bad",
    "https://jamen.do/t/1%2f..","//jamendo.invalid/track/1","https://www.jamendo.com/track/-2"])
    assert.equal(parseSourceLink(v),null,v);
  assert.throws(()=>embedLink({...playlist,id:"x&autoplay=1"}));
  assert.equal(new URL(externalSearch("jamendo","Tình & yêu")).searchParams.get("q"),"Tình & yêu");
  assert.equal(new URL(externalSearch("youtube","Đen & MIN")).searchParams.get("search_query"),"Đen & MIN");
});
