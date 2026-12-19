import {follow,rimField} from "../app/optics.ts";
import assert from "node:assert/strict";
import {test} from "node:test";

test("a tap has the same response over time at 60-144 Hz", () => {
  for (const freq of [60,90,120,144]) {
    for (const omega of [18,27,32]) {
      let x=0, speed=0;
      for (let i=1; i<=freq; i++) {
        const next=follow(x,speed,240,omega,1/freq);
        assert.ok(next.x>=x && next.x<=240);
        ({x,speed}=next);
        const target=follow(0,0,240,omega,i/freq);
        assert.ok(Math.abs(x-target.x)<1e-9 && Math.abs(speed-target.speed)<1e-9);
      }
      assert.ok(240-x<.001);
    }
  }
});
test("swapping direction during a slide preserves velocity and returns to rest", () => {
  let {x,speed}=follow(0,0,240,18,.075);
  const pivot=follow(x,speed,0,18,0);
  assert.equal(pivot.x,x);
  assert.ok(Math.abs(pivot.speed-speed)<1e-9);
  for (const dt of [.008,.032,.075,.05,.016,.01,.09,.45])
    ({x,speed}=follow(x,speed,0,18,dt));
  assert.ok(x<.01 && Math.abs(speed)<.2);
});
test("glass curves toward the image, with neutral center and feathered inset", () => {
  for (const [w,h,r,band] of [[152,50,13,6],[320,160,17,10],[506,260,22,10]]) {
    const rows=rimField(w,h,r,band);
    const at=(x,y)=>Array.from(rows.slice((x+y*w)*4,(x+y*w)*4+4));
    assert.deepEqual(at(w/2,h/2),[128,128,0,255]);
    assert.deepEqual(at(0,0),[128,128,0,255]);
    assert.ok(at(0,h/2)[0]>225 && at(w-1,h/2)[0]<31);
    assert.ok(at(w/2,0)[1]>225 && at(w/2,h-1)[1]<31);
    for(let x=0;x<band;x++) {
      assert.ok(at(x,h/2)[2]>at(x+1,h/2)[2]);
      assert.ok(at(x,h/2)[0]+at(w-1-x,h/2)[0]===256);
    }
  }
});
