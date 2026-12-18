import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Race} from '../src/core.js';
import {handleApi as rawApi, MemStore} from '../worker/api.js';

// Each player's private token is remembered here and sent with their own requests, as the real client does.
const tokens=new Map();
async function handleApi(req,store){
  const body=req.method==='POST'?await req.clone().json():{},pid=body.pid||new URL(req.url).searchParams.get('pid'),headers=new Headers(req.headers);
  if(tokens.has(pid))headers.set('X-Rally-Token',tokens.get(pid));
  const res=await rawApi(new Request(req,{headers}),store),data=await res.clone().json();
  if(data.token)tokens.set(data.pid,data.token);
  return res;
}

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
test('online rooms accept every course in the game',async()=>{
  const {COURSES}=await import('../src/core.js'),store=new MemStore();
  const call=(path,body)=>handleApi(new Request('http://x'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),store).then(r=>r.json());
  const host=await call('/api/rooms',{name:'H'});
  for(const c of COURSES){const res=await call(`/api/rooms/${host.code}/update`,{pid:host.pid,course:c.id});assert.equal(res.room.course,c.id);}
});
test('a host can close the table and closed tables refuse new riders',async()=>{
  const store=new MemStore(),call=(path,body)=>handleApi(new Request('http://x'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),store).then(async r=>({status:r.status,...await r.json()}));
  const host=await call('/api/rooms',{name:'H'});
  await call(`/api/rooms/${host.code}/update`,{pid:host.pid,phase:'closed'});
  const late=await call(`/api/rooms/${host.code}/join`,{name:'Late'});
  assert.equal(late.status,410);
});
test('when the host leaves, the table passes to the next rider instead of dying',async()=>{
  const store=new MemStore(),post=(path,body)=>handleApi(new Request('http://x'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}),store).then(r=>r.json()),get=(path)=>handleApi(new Request('http://x'+path),store).then(r=>r.json());
  const host=await post('/api/rooms',{name:'Blake'}),guest=await post(`/api/rooms/${host.code}/join`,{name:'Nya'});
  await post(`/api/rooms/${host.code}/leave`,{pid:host.pid});
  const view=await get(`/api/rooms/${host.code}?pid=${guest.pid}`);
  assert.equal(view.room.host,guest.pid,'the guest becomes the host');
  assert.equal(view.players.length,1);
});

test('booth seating: you plus 5 bots fills all six seats',async()=>{
  const src=(await import('node:fs')).readFileSync('src/app.js','utf8');
  assert.ok(/const want = Math\.min\(net\.room\.bots, 6 - seated\.length\); for \(let i = 0; i < want; i\+\+\)/.test(src),'the seat count is fixed before seating bots');
});

test('knowing another rider\'s public id is not enough to act as them',async()=>{
  const store=new MemStore(),call=(path,body,token)=>rawApi(new Request('http://x'+path,{method:body?'POST':'GET',headers:{'content-type':'application/json',...(token?{'X-Rally-Token':token}:{})},...(body?{body:JSON.stringify(body)}:{})}),store).then(async r=>({status:r.status,...await r.json()}));
  const host=await call('/api/rooms',{name:'H'}),guest=await call(`/api/rooms/${host.code}/join`,{name:'G'}),room=`/api/rooms/${host.code}`;
  const view=await call(`${room}?pid=${guest.pid}`,null,guest.token);
  assert.equal(view.status,200);
  for(const reply of [guest,view])assert.ok(!JSON.stringify(reply).includes(host.token),'the host token is never sent to a guest');
  for(const token of [undefined,'',guest.token]){
    assert.equal((await call(`${room}/update`,{pid:host.pid,course:'frost'},token)).status,403);
    assert.equal((await call(`${room}/leave`,{pid:host.pid},token)).status,403);
    assert.equal((await call(`${room}?pid=${host.pid}`,null,token)).status,403);
  }
  assert.equal((await call(`${room}/update`,{pid:host.pid,course:'frost'},host.token)).room.course,'frost');
  assert.equal((await call(`${room}/leave`,{pid:host.pid,token:host.token})).status,200,'the page-close beacon can send the token in the body');
});
