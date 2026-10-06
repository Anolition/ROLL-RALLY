import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {JSDOM} from 'jsdom';
import * as core from '../src/core.js';

function fakeScene(){return class{constructor(){this.camera={position:{set(){}}};this.focus={set(){}};}setHero(type,mount,cosmetics){this.hero={type,mount,cosmetics:{...cosmetics}};}buildCourse(course){this.course=course;}setQuality(q){this.quality=q;}startRace(){this.started=true;}gerald(mode,talking){this.geraldMode=mode;}update(){}};}
class FakeAudio{constructor(settings){this.settings=settings;}async start(){this.started=true;}effect(){}setMode(mode){this.mode=mode;}setPaused(v){this.paused=v;}apply(){this.applied=(this.applied||0)+1;}newRace(){}update(){}}
async function boot(storage={}){
  const dom=new JSDOM(await readFile('src/index.html','utf8'),{url:'https://rally.example',runScripts:'outside-only'});
  const w=dom.window;
  for(const [k,v] of Object.entries(storage))w.localStorage.setItem(k,JSON.stringify(v));
  w.core=core;w.MockScene=fakeScene();w.MockAudio=FakeAudio;w.matchMedia=()=>({matches:false});w.requestAnimationFrame=fn=>{w.frame=fn;};
  const source=(await readFile('src/app.js','utf8')).replace(/^import .*;\n/gm,'');
  w.eval('const {RACERS,COURSES,COSMETICS,MOUNTS,mountsFor,COIN_REWARDS,Race,VERSION,ordinal,sectionAt,minimapPoint}=window.core;const RallyScene=window.MockScene;const RallyAudio=window.MockAudio;\n'+source);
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
  assert.equal($('#roster').querySelectorAll('[data-racer]').length,8);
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
  assert.equal(R.profile.coins,10);
  assert.equal(R.profile.cosmetics.hat,'halo');
  assert.equal($('#coin-count').textContent,'10');
  await click('[data-cosmetic=hat][data-value=viking]');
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
