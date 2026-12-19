import {test} from "node:test";
import assert from "node:assert/strict";
import {linkFor,routeFor} from "../lib/routes.ts";
test("Legacy links and accented searches round-trip through canonical paths",()=>{
  for(const [route,url] of [["song/abc","/bai/abc"],["@hoa","/nghe-si/hoa"],["search/Đồi #2 / A&B","/tim/"+encodeURIComponent("Đồi #2 / A&B")],["install","/cai-dat"],["library","/thu-vien"],["personal","/ca-nhan"],["all","/tat-ca"],["home","/"]]){
    assert.equal(linkFor(route),url);
    assert.equal(routeFor(url),route);
    assert.equal(routeFor("/","#"+encodeURI(route)),route);
  }
  assert.equal(routeFor("/","#%zz"),"home");
  assert.equal(linkFor("__proto__"),"/");
});
