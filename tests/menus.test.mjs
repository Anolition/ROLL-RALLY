import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../src/core.js';
import * as lines from '../src/lines.js';

function fakeScene(){return class{constructor(){this.camera={position:{set(){}}};this.focus={set(){}};}setLobby(p){this.lobby=p;}setPodium(p){this.podium=p;}setHero(type,mount,cosmetics){this.hero={type,mount,cosmetics:{...cosmetics}};}buildCourse(course){this.course=course;}setQuality(q){this.quality=q;}startRace(){this.started=true;}gerald(mode,talking){this.geraldMode=mode;}update(){}};}
class FakeAudio{constructor(settings){this.settings=settings;}async start(){this.started=true;}effect(){}setMode(mode){this.mode=mode;}setPaused(v){this.paused=v;}apply(){this.applied=(this.applied||0)+1;}newRace(){}update(){}}
async function boot(storage={}){
  const dom=new JSDOM(await readFile('src/index.html','utf8'),{url:'https://rally.example',runScripts:'outside-only'});
  const w=dom.window;
  for(const [k,v] of Object.entries(storage))w.localStorage.setItem(k,JSON.stringify(v));
  w.core=core;w.lines=lines;w.MockScene=fakeScene();w.MockAudio=FakeAudio;w.matchMedia=()=>({matches:false});w.requestAnimationFrame=fn=>{w.frame=fn;};
  const source=(await readFile('src/app.js','utf8')).replace(/^import .*;\n/gm,'');
  w.eval('const {RACERS,COURSES,COSMETICS,MOUNTS,mountsFor,COIN_REWARDS,Race,VERSION,ordinal,sectionAt,minimapPoint,PLAYABLE,withBonus}=window.core;const {GERALD,GORRAK:GORRAK_LINES,MARIGOLD,TITLES,pick}=window.lines;const RallyScene=window.MockScene;const RallyAudio=window.MockAudio;\n'+source);
  const $=(s)=>w.document.querySelector(s);
  const click=async(s)=>{$(s).click();await new Promise(r=>setTimeout(r,0));};
  const visible=(id)=>!$('#'+id).hidden;
  const key=(code,type='keydown')=>w.dispatchEvent(new w.KeyboardEvent(type,{code}));
  return {w,$,click,visible,key,R:w.__RALLY__};
}

test('title opens the tavern hub; picking a wisp and mount updates the profile and the 3D tavern',async()=>{
  const {$,click,visible,R}=await boot();
  assert.ok(visible('title'));
  await click('[data-action=enter]');
  assert.ok(visible('hub'));
  assert.equal($('#roster').querySelectorAll('[data-racer]').length,13);
  await click('[data-racer=ice]');
  assert.equal(R.profile.racer,'ice');
  assert.equal($('#hero-name').textContent,'Rime');
  assert.equal(R.scene.hero.type,'ice');
  await click('[data-mount=carpet]');
  assert.equal(R.profile.mount,'carpet');
  assert.equal(R.scene.hero.mount,'carpet');
  assert.ok($('[data-racer=ice]').classList.contains('active'));
});

test('course select builds the course, starts a race, Escape pauses and leaving asks first',async()=>{
  const {$,click,visible,key,R}=await boot();
  await click('[data-action=enter]');
  await click('#hub [data-action=course]');
  assert.ok(visible('course'));
  await click('[data-course=frost]');
  assert.equal(R.scene.course,'frost');
  await click('#course [data-action=start]');
  assert.ok(visible('race'));
  assert.equal(R.race.course.id,'frost');
  key('Escape');
  assert.ok(visible('pause-overlay'));
  await click('[data-action=quit]');
  assert.ok(visible('exit-confirm'));
  await click('[data-action=confirm-exit]');
  assert.ok(visible('hub'));
  assert.equal(R.race,null);
});

test('wardrobe choices persist and reach the hero model; D20 colour reaches the HUD',async()=>{
  const {$,click,w,R}=await boot();
  await click('[data-action=enter]');
  await click('#hub [data-action=cosmetics]');
  await click('[data-cosmetic=hat][data-value=wizard]');
  await click('[data-cosmetic=dice][data-value=midnight]');
  assert.equal(R.scene.hero.cosmetics.hat,'wizard');
  const saved=JSON.parse(w.localStorage.getItem('rr-profile-v3'));
  assert.equal(saved.cosmetics.hat,'wizard');
  await click('#cosmetics [data-action=course]');
  await click('#course [data-action=start]');
  w.frame(performance.now()+16);
  assert.equal($('#die').style.getPropertyValue('--dice-color'),'#273c6c');
});

test('profile saves a name safely, settings persist, and the sound button mutes everything',async()=>{
  const {$,click,w,R}=await boot();
  await click('[data-action=enter]');
  await click('#hub [data-action=profile]');
  $('#rider-name').value='  <Blake>   the   Bold ';
  await click('[data-action=save-profile]');
  assert.equal(R.profile.name,'<Blake> the Bold');
  assert.equal($('#profile-label').textContent,'<Blake> the Bold');
  await click('[data-action=hub]');
  await click('#hub [data-action=settings]');
  const vol=$('#music-volume');vol.value='30';vol.dispatchEvent(new w.Event('input'));
  assert.equal(JSON.parse(w.localStorage.getItem('rr-settings-v3')).music,30);
  await click('#sound-toggle');
  assert.ok($('#sound-toggle').classList.contains('muted'));
});

test("Gorrak's counter sells with coins, refuses the broke, and keeps the victory crown for winners",async()=>{
  const {$,click,w,R}=await boot({'rr-profile-v3':{coins:210,wins:0}});
  await click('[data-action=enter]');
  await click('#hub [data-action=cosmetics]');
  assert.ok($('[data-cosmetic=hat][data-value=halo]').classList.contains('locked'));
  await click('[data-cosmetic=hat][data-value=halo]');
  assert.equal(R.profile.coins,210,'the first tap only tries it on');assert.ok(!$('#try-on').hidden,'try-on bar shows');
  await click('[data-cosmetic=hat][data-value=halo]');
  assert.equal(R.profile.coins,10);
  assert.equal(R.profile.cosmetics.hat,'halo');
  assert.equal($('#coin-count').textContent,'10');
  await click('[data-cosmetic=hat][data-value=viking]');await click('[data-cosmetic=hat][data-value=viking]');
  assert.equal(R.profile.cosmetics.hat,'halo','cannot afford the raider helm');
  assert.match($('#gorrak-line').textContent,/coin|charity|count/i);
  await click('[data-cosmetic=hat][data-value=victory]');
  assert.notEqual(R.profile.cosmetics.hat,'victory');
  assert.equal(JSON.parse(w.localStorage.getItem('rr-profile-v3')).owned.hat[0],'halo');
});

test('each wisp offers its own signature mount and switching wisps never keeps a mount that is not theirs',async()=>{
  const {$,click,R}=await boot();
  await click('[data-action=enter]');
  assert.ok($('[data-mount=skillet]'),'Ember rides the cinder skillet');
  assert.equal($('[data-mount=shell]'),null);
  await click('[data-mount=skillet]');
  await click('[data-racer=water]');
  assert.equal(R.profile.mount,'shell');
  assert.ok($('[data-mount=shell]').classList.contains('signature'));
  assert.equal($('[data-mount=skillet]'),null);
});

test("Gerald's training is its own solo race, every step must be done, and it pays out once",async()=>{
  const {$,click,w,R}=await boot();
  await click('[data-action=enter]');
  assert.equal($('#training-badge').hidden,false,'new players see the training badge');
  await click('#hub [data-action=course]');await click('#course [data-action=start]');
  assert.equal($('#coach').hidden,true,'real races have no tutorial');
  await click('[data-action=pause]');await click('[data-action=quit]');await click('[data-action=confirm-exit]');
  await click('#hub [data-action=training]');
  const race=R.race;assert.equal(race.riders.length,1,'just you');
  assert.equal($('#coach-title').textContent,'Get rolling');
  race.countdown=0;race.step(1/60,{});race.time=2;race.player.speed=20;
  let t=performance.now();w.frame(t+=16);
  assert.equal($('#coach-title').textContent,'Steer');
  for(let i=0;i<200;i++)w.frame(t+=16);
  assert.equal($('#coach-title').textContent,'Steer','steps wait until you actually do them');
  const coins=R.profile.coins;
  // finish every remaining step by feeding the events they wait for
  const feed=(e)=>{race.events.push(e);w.frame(t+=16);};
  w.dispatchEvent(new w.KeyboardEvent('keydown',{code:'KeyD'}));for(let i=0;i<90;i++)w.frame(t+=16);w.dispatchEvent(new w.KeyboardEvent('keyup',{code:'KeyD'}));
  assert.equal($('#coach-title').textContent,'Drift for a boost');
  feed({type:'boost',tier:1});feed({type:'pickup'});feed({type:'cast',actor:'you'});feed({type:'jump'});feed({type:'shortcut'});
  assert.equal($('#coach').hidden,true);
  assert.equal(R.profile.coins,coins+50,'first completion pays 50 coins');
  assert.equal(JSON.parse(w.localStorage.getItem('rr-profile-v3')).tutorialDone,true);
});

test('a connected controller steers, accelerates and drifts',async()=>{
  const {w,R,click}=await boot({'rr-profile-v3':{tutorialDone:true}});
  const pad={connected:true,axes:[0.9,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===7||i===5,value:i===7||i===5?1:0}))};
  w.navigator.getGamepads=()=>[pad];
  await click('[data-action=enter]');await click('#hub [data-action=course]');await click('#course [data-action=start]');
  const race=R.race;race.countdown=0;race.step(1/60,{});const lane0=race.player.lane;
  let t=performance.now();for(let i=0;i<120;i++)w.frame(t+=16);
  assert.ok(race.player.speed>5,'right trigger is gas');
  assert.ok(race.player.lane!==lane0,'left stick steers');
});

test('offline races can run with 4, 5 or 6 riders',async()=>{
  const {$,click,R}=await boot({'rr-profile-v3':{tutorialDone:true}});
  await click('[data-action=enter]');await click('#hub [data-action=course]');
  await click('[data-riders="6"]');assert.ok($('[data-riders="6"]').classList.contains('active'));
  await click('#course [data-action=start]');
  assert.equal(R.race.riders.length,6);
  assert.equal(new Set(R.race.riders.map(r=>r.racer)).size,6,'every rider is a different wisp');
});

test('Time Trial: just you, no dice, a Haste to start; finishing saves a ghost and awards medals',async()=>{
  const {$,click,w,R}=await boot({'rr-profile-v3':{tutorialDone:true,coins:0}});
  await click('[data-action=enter]');await click('#hub [data-action=course]');
  await click('[data-race-mode=tt]');
  await click('#course [data-action=start]');
  const race=R.race;
  assert.equal(race.riders.length,1);
  assert.equal(race.player.item,'Haste');
  assert.ok(race.pickups.every(p=>!p.active),'no Fate dice in a time trial');
  race.countdown=0;race.step(1/60,{});
  let t=performance.now();for(let i=0;i<30;i++){race.step(1/60,{throttle:1});w.frame(t+=16);}
  race.time=60;race.player.progress=race.total-1;race.player.speed=35;
  for(let i=0;i<20&&race.phase!=='finished';i++){race.step(1/60,{throttle:1});w.frame(t+=16);}
  w.frame(t+=16);
  const ghost=JSON.parse(w.localStorage.getItem('rr-ghost-v1:'+race.course.id));
  assert.ok(ghost&&ghost.samples.length>0,'the run is saved as a ghost');
  assert.ok(R.profile.coins>0,'a 60 s two-lap run earns medals');
  assert.match($('#result-heading').textContent,/Gold|Gerald|Silver|Bronze/);
});

test('offline: when you finish, bots race on to real times; only those 15 s behind your finish get a DNF',async()=>{
  const {$,click,w,R}=await boot({'rr-profile-v3':{tutorialDone:true}});
  await click('[data-action=enter]');await click('#hub [data-action=course]');
  await click('[data-race-mode=gp]');await click('[data-riders="6"]');await click('#course [data-action=start]');
  const race=R.race;race.countdown=0;race.step(1/60,{});
  // put you 1 m from the line with the bots spread from just behind to far behind
  race.time=90;race.player.progress=race.total-1;race.player.speed=34;
  race.riders.slice(1).forEach((r,i)=>{r.progress=race.total-[40,120,260,600,1400][i];r.speed=33;});
  let t=performance.now();for(let i=0;i<30&&race.phase!=='finished';i++){race.step(1/60,{throttle:1});w.frame(t+=16);}
  w.frame(t+=16);
  const bots=race.riders.slice(1);
  assert.ok(bots.every(r=>r.finished),'everyone has a result');
  const timed=bots.filter(r=>r.finishTime<1e5),dnf=bots.filter(r=>r.finishTime>=1e5);
  assert.ok(timed.length>=2,'close bots get real finish times');
  assert.ok(dnf.length>=1,'a bot far behind still gets a DNF');
  for(const r of timed)assert.ok(r.finishTime<=race.player.finishTime+15.5,'timed bots finished within 15 s of you');
  assert.match($('#result-table').textContent,/\d:\d\d/);
});

test('map notes: N marks the exact spot with your note, and Settings can copy them',async()=>{
  const {$,click,w,R}=await boot({'rr-profile-v3':{tutorialDone:true},'rr-mapnotes':1});
  await click('[data-action=enter]');await click('#hub [data-action=course]');await click('#course [data-action=start]');
  const race=R.race;race.countdown=0;race.step(1/60,{});race.player.progress=race.course.length*0.41;
  w.prompt=()=>'Fey Path shoves me into the wall';
  w.dispatchEvent(new w.KeyboardEvent('keydown',{code:'KeyN'}));
  await new Promise(r=>setTimeout(r,80));
  const notes=JSON.parse(w.localStorage.getItem('rr-map-notes'));
  assert.equal(notes.length,1);
  assert.match(notes[0],/lap 1 · \d+ m \(41%\)/);
  assert.match(notes[0],/Fey Path shoves me into the wall/);
});

test('map notes stay hidden and inert for regular players',async()=>{
  const {$,click,w,R}=await boot({'rr-profile-v3':{tutorialDone:true}});
  await click('[data-action=enter]');await click('#hub [data-action=course]');await click('#course [data-action=start]');
  let asked=false;w.prompt=()=>{asked=true;return 'x';};
  w.dispatchEvent(new w.KeyboardEvent('keydown',{code:'KeyN'}));
  await new Promise(r=>setTimeout(r,80));
  assert.equal(asked,false,'N does nothing');
  assert.ok(!w.document.documentElement.classList.contains('mapnotes'));
});

test('Gerald is developer-only: hidden from the roster and the name Anolition is reserved',async()=>{
  const {$,click,R}=await boot({'rr-profile-v3':{tutorialDone:true,racer:'gerald',mount:'hotrod'}});
  await click('[data-action=enter]');
  assert.equal($('#roster').querySelectorAll('[data-racer]').length,13);
  assert.ok(!$('[data-racer=gerald]'),'no Gerald button');
  assert.equal(R.profile.racer,'fire','a saved Gerald falls back to Ember without the unlock');
  await click('[data-action=profile]');
  $('#rider-name').value='anolition';await click('[data-action=save-profile]');
  assert.notEqual(R.profile.name.toLowerCase(),'anolition');
  assert.match($('#profile-message').textContent,/management/i);
});

test('with the developer unlock, Gerald and his hot rod are in the roster',async()=>{
  const {$,click,R}=await boot({'rr-profile-v3':{tutorialDone:true},'rr-dev':1});
  await click('[data-action=enter]');
  assert.equal($('#roster').querySelectorAll('[data-racer]').length,14);
  await click('[data-racer=gerald]');
  assert.equal(R.profile.racer,'gerald');assert.equal(R.profile.mount,'hotrod');
});

test('base wisps place a bonus point; it shows on the card and counts in the race',async()=>{
  const {$,click,R}=await boot({'rr-profile-v3':{tutorialDone:true,racer:'water'}});
  await click('[data-action=enter]');
  assert.ok(!$('#hero-bonus').hidden);
  await click('[data-bonus=str]');
  assert.match($('#hero-stats').textContent,/STR\+1/);
  await click('#hub [data-action=course]');await click('#course [data-action=start]');
  assert.equal(R.race.player.stats.str,1);
  await click('[data-action=hub]');
});

test('creatures with a trait get no bonus point',async()=>{
  const {$,click}=await boot({'rr-profile-v3':{tutorialDone:true,racer:'slime'}});
  await click('[data-action=enter]');
  assert.ok($('#hero-bonus').hidden);
});
