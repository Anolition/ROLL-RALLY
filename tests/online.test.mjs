import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Race} from '../src/core.js';
import {handleApi, MemStore} from '../worker/api.js';

const roster=[{id:'you',name:'A',racer:'fire',mount:'skillet',kind:'local',slot:1},{id:'p:b',name:'B',racer:'ice',mount:'sled',kind:'remote',slot:0},{id:'ai0',name:'Mosswick',racer:'storm',mount:'shield',kind:'bot',slot:2}];
test('online races use a shared grid, follow remote snapshots and forward spell effects to their owners',()=>{
  const r=new Race({roster});r.countdown=0;
  assert.equal(r.player.id,'you');assert.equal(r.player.progress,-4,'grid slot is shared across clients');
  const fx=[],rods=[];r.onEffect=(t,f)=>fx.push([t.id,f]);r.onRod=(x)=>rods.push(x);
  r.step(1/60,{});r.applySnapshot(r.riders[1],{progress:20,lane:3,speed:25});
  for(let i=0;i<24;i++)r.step(1/60,{throttle:1});
  assert.ok(Math.abs(r.riders[1].progress-30)<5,'remote rider dead-reckons toward its snapshot (up to 0.5 s ahead)');
  r.player.item='Thunderwave';r.player.progress=r.riders[1].progress;r.cast();
  assert.deepEqual(fx[0][0],'p:b');assert.equal(r.riders[1].stun,0,'remote riders are not stunned locally');
  r.player.item='Grease';r.cast();assert.equal(rods.length,1);
  r.addRemoteRod({s:100,lane:0,grease:true},'p:b');assert.ok(r.rods.at(-1).used.has('p:b:all'));
  r.applySnapshot(r.riders[1],{progress:r.total,speed:0,finished:true,finishTime:61.5});
  assert.equal(r.finishers[0].id,'p:b');
});
test('room API: create, join by code, signal, host-only settings, full rooms and bad codes',async()=>{
  const store=new MemStore(),call=(path,body)=>handleApi(new Request('http://x'+path,body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),store).then(async r=>({status:r.status,...await r.json()}));
  const host=await call('/api/rooms',{name:'Blake',racer:'fire'});assert.match(host.code,/^[A-Z]{4}$/);
  const guest=await call(`/api/rooms/${host.code}/join`,{name:'<b>Nya</b>',racer:'ice'});assert.equal(guest.status,200);
  await call(`/api/rooms/${host.code}/signal`,{pid:host.pid,to:guest.pid,data:{kind:'offer',sdp:'v=0'}});
  const view=await call(`/api/rooms/${host.code}?pid=${guest.pid}&after=0`);
  assert.equal(view.players.length,2);assert.equal(view.players[1].name,'bNya/b','names are sanitised');assert.equal(view.signals[0].data.kind,'offer');
  await call(`/api/rooms/${host.code}/update`,{pid:guest.pid,course:'frost'});assert.equal((await call(`/api/rooms/${host.code}?pid=${host.pid}`)).room.course,'wildwood','guests cannot change the course');
  await call(`/api/rooms/${host.code}/update`,{pid:host.pid,course:'frost',phase:'racing',start:123});
  const late=await call(`/api/rooms/${host.code}/join`,{name:'Late'});assert.equal(late.status,409);
  assert.equal((await call('/api/rooms/QQQQ/join',{name:'x'})).status,404);
});
