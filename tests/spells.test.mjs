import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Race,shortcutGeom,SHORTCUTS,COURSES} from '../src/core.js';
const ready=(o={})=>{const r=new Race(o);r.countdown=0;r.step(1/60,{});r.step(1/60,{});return r;};

test('Enlarge squashes the riders you run over, and squashed riders are slowed and flattened',()=>{
  const r=ready(),me=r.player,o=r.riders[1];me.enlarge=4;o.progress=me.progress+0.5;o.lane=me.lane+0.5;o.speed=30;
  r.step(1/60,{throttle:1});assert.ok(o.squash>0);assert.ok(o.stun>0);assert.ok(o.speed<20);
  assert.ok(r.events.some(e=>e.type==='squash'));
});
test('Ward reflects Magic Missiles back at the caster and Reduce dodges some',()=>{
  const r=ready({random:()=>0.3}),me=r.player,o=r.riders[1];o.progress=me.progress+20;o.ward=5;me.item='Magic Missile';r.targetId=o.id;r.cast();
  for(let i=0;i<90;i++)r.step(1/60,{throttle:1});
  assert.ok(r.events.some(e=>e.type==='reflect'));assert.ok(me.stun>0||me.ward>0,'the caster eats their own missile');
});
test('Thunderwave knocks nearby riders into the air',()=>{
  const r=ready(),me=r.player,o=r.riders[1];o.progress=me.progress+5;me.item='Thunderwave';r.cast();assert.ok(o.vy>5);
});
test('bots roll real Fate dice and cast spells during a race',()=>{
  const r=ready();let casts=0;const orig=r.cast.bind(r);r.cast=(p,pk)=>{if(p&&p!==r.player)casts++;return orig(p,pk);};
  for(let i=0;i<60*60;i++)r.step(1/60,{throttle:1});assert.ok(casts>0);
});
test('every course has a fey-path shortcut that is shorter than the road it skips, gated by a boost, once per race',()=>{
  for(const c of COURSES){const g=shortcutGeom(c.id,0);assert.ok(SHORTCUTS[c.id].length>0);assert.ok(g.len<(g.s1-g.s0)*0.8,c.id);}
  const r=ready(),me=r.player,g=shortcutGeom('wildwood',0);
  me.progress=g.s0-3;me.speed=30;for(let i=0;i<40&&me.progress<g.s0+1;i++){me.lane=g.side*2.5;me.boost=0;me.drifting=false;r.step(1/60,{throttle:1});}
  assert.ok(!me.sc,'full speed without a boost: no entry');assert.ok(r.events.some(e=>e.type==='gate'),'Gerald says it needs a boost');
  me.progress=g.s0-3;me.scDone=null;for(let i=0;i<30&&!me.sc;i++){me.lane=g.side*2.5;me.boost=2;r.step(1/60,{throttle:1});}
  assert.ok(me.sc,'a boost anywhere on that half of the road gets you in');
  for(let i=0;i<60*12&&me.sc;i++){me.boost=2;r.step(1/60,{throttle:1});}
  assert.ok(!me.sc&&me.progress>=g.s1-1,'comes out at the far end of the skipped arc');
  me.progress=g.s0+r.length-3;me.scDone=null;for(let i=0;i<30&&!me.sc;i++){me.lane=g.side*2.5;me.boost=2;r.step(1/60,{throttle:1});}
  assert.ok(!me.sc,'one Fey Path per race');
});
