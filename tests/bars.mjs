import {test} from "node:test";
import assert from "node:assert/strict";
import {nextBars} from "../app/bars.ts";

function gesture(max=850, height=116) {
  let state={hidden:false,anchor:0};
  return (y,pinned=false) => (state=nextBars(state,y,max,height,pinned)).hidden;
}

test("Keep the first screen stable and reveal on a short upward swipe",()=>{
  const hidden=gesture();
  assert.deepEqual([0,62,115,116,250,243,245,241,255,267,275].map(y=>hidden(y)),
    [false,false,false,true,true,true,true,false,false,false,true]);
});

test("Small reversals neither flicker nor accumulate into spurious gestures",()=>{
  for(const step of [1,2,4,8,17,34]){
    const hidden=gesture();
    hidden(300,true);
    for(let y=300;y<334;y+=step)assert.equal(hidden(y),false);
    assert.equal(hidden(334),true);
    for(let i=0;i<10;i++){
      assert.equal(hidden(326),true);
      assert.equal(hidden(334),true);
    }
    assert.equal(hidden(325),false);
  }
});

test("Editing, a modal or reduced motion pins the controls and resets the distance",()=>{
  const hidden=gesture();
  assert.equal(hidden(300),true);
  assert.equal(hidden(330,true),false);
  assert.equal(hidden(500,true),false);
  assert.equal(hidden(533),false);
  assert.equal(hidden(534),true);
  assert.equal(hidden(4),false);
});

test("Ignore rubber-band recoil, short pages and shrinking results",()=>{
  const hidden=gesture(400);
  assert.deepEqual([-20,0,390,445,400,392,391,-38].map(y=>hidden(y)),
    [false,false,true,true,true,true,false,false]);
  assert.equal(gesture(112)(180),false);
  assert.deepEqual(nextBars({hidden:true,anchor:650},140,85,116,false),{hidden:false,anchor:85});
});
