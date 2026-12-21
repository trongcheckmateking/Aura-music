import "./clarity.mjs";
import "./shelves.mjs";
import "./bars.mjs";
import {follow,rimField,lensShape,rebound,defaultBounce,releaseFrames} from "../app/optics.ts";
import assert from "node:assert/strict";
import {test} from "node:test";

test("a trailing edge has the same response over time at 60-144 Hz", () => {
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

test("a bouncy tab settles identically at 60–144 Hz and its amount can be tuned",()=>{
  for (const amount of [0,.2,defaultBounce,1]) {
    for (const hz of [60,90,120,144]) {
      let s={x:0,speed:0}, peak=0;
      for (let frame=1;frame<=hz;frame++) {
        s=rebound(s.x,s.speed,1,1/hz,amount);
        const ref=rebound(0,0,1,frame/hz,amount);
        assert.ok(Math.abs(s.x-ref.x)<1e-10 && Math.abs(s.speed-ref.speed)<1e-9);
        peak=Math.max(peak,s.x);
      }
      assert.ok(Math.abs(s.x-1)<.0001 && Math.abs(s.speed)<.004);
      if (!amount) assert.ok(peak<=1);
      if (amount===defaultBounce) assert.ok(peak>1.08 && peak<1.10);
      if (amount===1) assert.ok(peak>1.23 && peak<1.26);
    }
    const frames=releaseFrames(amount);
    assert.equal(frames.at(-1).scale,"1");
    assert.equal(parseFloat(frames[1].scale)>1,amount>0);
  }
});
test("reversing a two-tab jump preserves inertia, including after an uneven frame",()=>{
  const first=rebound(0,0,2,.073);
  const turn=rebound(first.x,first.speed,0,0);
  assert.ok(Math.abs(first.x-turn.x)<1e-12 && Math.abs(first.speed-turn.speed)<1e-12);
  let s=turn;
  for(const dt of [.007,.017,.058,.033,.1,.06,.75]) s=rebound(s.x,s.speed,0,dt);
  assert.ok(Math.abs(s.x)<.001 && Math.abs(s.speed)<.01);
});
test("the lens stretches in transit, compresses at a wall and never leaves its rail",()=>{
  for(const p of [-.35,0,.65,1.15]) for(const v of [-25,-7,0,7,25]) {
    for(let i=-100;i<=300;i++) {
      const {x,width,height,lift,energy}=lensShape(i/100,v,p,2);
      assert.ok(x-width/2>=-.500001 && x+width/2<=2.500001);
      assert.ok(width>.78 && width<1.4 && height>.83 && height<1.2);
      assert.ok(lift<3.1 && energy>=0 && energy<=1);
    }
  }
  assert.ok(lensShape(.8,14,0,2).width>1.28);
  assert.ok(lensShape(2.12,0,0,2).width<.92);
  assert.ok(lensShape(2.12,0,0,2).height>1.07);
  for (const i of [0,1,2])
    assert.deepEqual(lensShape(i,0,0,2),{x:i,width:1,height:1,lift:0,shine:0,energy:0});
});
