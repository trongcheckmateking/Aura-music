import test from "node:test";
import assert from "node:assert/strict";
import {verified,formatLabel,originals} from "../lib/music.ts";
test("Only verified FLAC and WAV enter the lossless shelf",()=>{
  assert.equal(originals.some(verified),false);
  for(const format of ["FLAC","WAV"]){
    assert.equal(formatLabel({format}),format+" (chưa xác minh)");
    assert.ok(verified({format,lossless_verified:1}));
  }
  assert.equal(verified({format:"MP3",lossless_verified:1}),false);
});
