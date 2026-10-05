export const VERSION='0.3.0';
export const RACERS={
 fire:{name:'Ember',element:'Fire Wisp',color:0xff7841,hex:'#ff944d',dex:1,str:0,con:0,arc:3,weight:'Light',description:'A bright spark with a dangerous streak. Strong magic, explosive boosts.'},
 water:{name:'Ripple',element:'Water Wisp',color:0x40bce9,hex:'#69dcff',dex:2,str:0,con:2,arc:1,weight:'Medium',description:'A steady current in a chaotic race. Balanced handling and resilient saves.'},
 wind:{name:'Zephyr',element:'Wind Wisp',color:0x93e6bc,hex:'#b7f1d7',dex:3,str:-2,con:-1,arc:2,weight:'Feather',description:'A mischievous breeze that never sits still. Nimble turns, delicate defenses.'},
 earth:{name:'Flint',element:'Earth Wisp',color:0xc6a16a,hex:'#e2bb7d',dex:-1,str:3,con:3,arc:0,weight:'Heavy',description:'A stubborn little mountain. Heavy, durable, and difficult to throw off course.'}
};
export const COURSES=[
 {id:'wildwood',name:'Lanternwood Circuit',region:'THE EMERALD WILDS',description:'Race beneath towering pines, ancient stone arches, and hundreds of drifting fireflies.',terrain:0x223d2a,trees:0x315c35,sky:0x91ada0,fog:0x91ada0,sun:0xffdf9b,road:0x77766b,accent:0xe9b965,difficulty:'Gentle bends',laps:2},
 {id:'sky',name:'Skyfall Ruins',region:'THE SHATTERED KINGDOM',description:'A forgotten kingdom above the clouds. Pale stone, floating islands, and luminous blue crystals.',terrain:0x496575,trees:0x5a8890,sky:0xaccfe1,fog:0xaccfe1,sun:0xf7f2d5,road:0x91a3ad,accent:0x65d6ff,difficulty:'Sweeping turns',laps:2},
 {id:'ember',name:'Cinder Crown',region:'THE ASHEN HIGHLANDS',description:'A twilight circuit through volcanic rock, copper towers, and rivers of glowing embers.',terrain:0x382e2d,trees:0x644332,sky:0x69504e,fog:0x69504e,sun:0xffba75,road:0x68605a,accent:0xff8a42,difficulty:'Quick rivals',laps:2}
];
export const LENGTH=600;
export function seeded(seed=1){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t^=t+Math.imul(t^t>>>7,61|t);return((t^t>>>14)>>>0)/4294967296;};}
export function fateItem(roll,random=Math.random){if(roll===1)return'Wild Magic';if(roll===20)return'Critical Surge';const tiers=roll<=5?['Immovable Rod','Reduce']:roll<=10?['Haste','Magic Missile']:roll<=15?['Ward','Grease','Blink']:['Enlarge','Thunderwave'];return tiers[Math.floor(random()*tiers.length)];}
export function ordinal(n){return n+(n===1?'st':n===2?'nd':n===3?'rd':'th');}
export function track(s,course='wildwood'){
 const t=s/LENGTH*Math.PI*2,k=course==='sky'?1.15:course==='ember'?.95:1;
 return {x:Math.cos(t)*100*k+Math.sin(t*3)*9,y:3+Math.sin(t*2)*3+(course==='sky'?Math.sin(t*3)*2:0),z:Math.sin(t)*78*k};
}
export function basis(s,course){const p=track(s,course),q=track(s+.1,course),dx=q.x-p.x,dz=q.z-p.z,len=Math.hypot(dx,dz);return{...p,tx:dx/len,tz:dz/len,nx:dz/len,nz:-dx/len};}
export class Race{
 constructor({racer='fire',mount='shield',name='Rider',course='wildwood',random=Math.random}={}){
  this.course=COURSES.find(c=>c.id===course)||COURSES[0];this.random=random;this.time=0;this.phase='countdown';this.countdown=3;this.events=[];this.finishers=[];this.rods=[];
  this.riders=[{id:'you',name,racer,mount,progress:0,lane:0,vx:0,y:0,vy:0,boost:0,stun:0,ward:0,enlarge:0,drift:0,item:null,roll:0,finished:false},...['water','wind','earth'].map((r,i)=>({id:'ai'+i,name:['Mosswick','Fenn','Aster'][i],racer:r,mount:i===1?'broom':'shield',progress:-3*(i+1),lane:[-3,0,3][i],vx:0,y:0,boost:0,stun:0,ward:0,enlarge:0,drift:0,item:null,finished:false,pace:21.3+i*.45+(course==='ember'?1.5:0)}))];
  this.pickups=Array.from({length:24},(_,i)=>({s:30+i*23,lane:[-3,0,3][i%3],used:new Set()}));
  this.hazards=Array.from({length:12},(_,i)=>({s:70+i*43,lane:[3,-3,0][i%3],used:new Set()}));
 }
 get player(){return this.riders[0]};
 emit(type,text,data={}){this.events.push({type,text,...data});}
 roll(){return 1+Math.floor(this.random()*20)}
 jump(){const p=this.player;if(this.phase==='race'&&!p.finished&&p.y===0&&p.stun<=0){p.vy=10;this.emit('jump','');}}
 cast(){const p=this.player;if(this.phase!=='race'||p.finished||!p.item)return;const item=p.item,arc=RACERS[p.racer].arc;p.item=null;this.emit('cast',item,{item});
  if(item==='Haste'||item==='Critical Surge'){p.boost=item==='Haste'?2.8+arc*.15:4;}
  else if(item==='Ward')p.ward=5+arc*.2;
  else if(item==='Blink'){p.progress=Math.min(this.course.laps*LENGTH,p.progress+24+arc*3);}
  else if(item==='Enlarge')p.enlarge=4;
  else if(item==='Reduce')p.enlarge=-4;
  else if(item==='Immovable Rod'||item==='Grease')this.rods.push({s:p.progress-5,lane:p.lane,grease:item==='Grease',used:new Set(['you'])});
  else if(item==='Wild Magic'){if(this.random()<.5)p.boost=3;else p.stun=1.2;}
  else if(item==='Magic Missile'){const targets=this.riders.filter(r=>r!==p&&!r.finished&&r.progress>p.progress).sort((a,b)=>a.progress-b.progress);const r=targets[0];if(r){r.stun=1.5+arc*.1;this.emit('hit',`${r.name} caught the missile.`); }else{p.boost=1;this.emit('hit','Clear road. The missile grants a small surge.');}}
  else if(item==='Thunderwave')this.riders.filter(r=>r!==p&&!r.finished&&Math.abs(r.progress-p.progress)<25).forEach(r=>{r.stun=1.1;r.lane=Math.max(-5,Math.min(5,r.lane+Math.sign(r.lane-p.lane||1)*3));});
 }
 step(dt,input={}){
  if(this.phase==='countdown'){this.countdown-=dt;if(this.countdown<=0){this.phase='race';this.emit('go','Riders! Let the questionable decisions begin!');}return;}
  if(this.phase!=='race')return;this.time+=dt;
  for(const r of this.riders){if(r.finished)continue;const old=r.progress;
   for(const key of ['boost','stun','ward'])r[key]=Math.max(0,r[key]-dt);r.enlarge=r.enlarge>0?Math.max(0,r.enlarge-dt):Math.min(0,r.enlarge+dt);
   let speed=22+(r.boost>0?12:0)-(r.stun>0?13:0);
   if(r===this.player){const dex=RACERS[r.racer].dex,steer=r.stun>0?0:input.steer||0;r.vx+=(steer*(22+dex*1.4)-r.vx*5)*dt;r.lane=Math.max(-5.6,Math.min(5.6,r.lane+r.vx*dt));if(Math.abs(r.lane)>5.1)speed*=.72;
    if(input.drift&&steer&&r.stun<=0){r.drift=Math.min(2,r.drift+dt);speed*=.95;}else{if(r.drift>.45){r.boost=Math.max(r.boost,Math.min(2.2,r.drift));this.emit('boost','Drift surge!');}r.drift=0;}
   }else{speed=r.pace+Math.sin(this.time*.8+Number(r.id.slice(2)))*1.2+(r.boost>0?8:0)-(r.stun>0?13:0);r.lane+=Math.sin(this.time*.6+Number(r.id.slice(2)))*.7*dt;r.lane=Math.max(-4.3,Math.min(4.3,r.lane));}
   r.vy=(r.vy||0)-24*dt;r.y=Math.max(0,r.y+(r.vy||0)*dt);if(r.y===0)r.vy=0;
   r.progress+=Math.max(3,speed)*dt;r.speed=speed;
   const lap=Math.floor(old/LENGTH);
   for(const pickup of this.pickups){const key=`${r.id}:${lap}`;const pos=pickup.s+lap*LENGTH;if(!pickup.used.has(key)&&old<=pos&&r.progress>=pos&&Math.abs(pickup.lane-r.lane)<1.9){pickup.used.add(key);if(r===this.player){r.roll=this.roll();r.item=fateItem(r.roll,this.random);this.emit('pickup',r.roll===20?'A NATURAL TWENTY! Now that is more like it!':r.roll===1?'Wild magic. Oh dear.':`Fate rolled ${r.roll}. ${r.item} is yours.`,{roll:r.roll,item:r.item});}else r.boost=1.2;}}
   const obstacles=[...this.hazards.map(h=>({...h,s:h.s+lap*LENGTH})),...this.rods];
   for(const h of obstacles){const key=`${r.id}:${lap}`;if(!h.used.has(key)&&old<=h.s&&r.progress>=h.s&&Math.abs(h.lane-r.lane)<1.35&&r.y<.9){h.used.add(key);const roll=this.roll(),save=roll+RACERS[r.racer].dex>=12;if(r.ward>0){if(r===this.player)this.emit('save','Ward absorbed the hit. Responsible magic. How dull.');}else if(!save){r.stun=h.grease?.8:1.2;if(r===this.player)this.emit('hit',`DEX save ${roll} ${RACERS[r.racer].dex>=0?'+':''}${RACERS[r.racer].dex}: failed!`);}else if(r===this.player)this.emit('save',`DEX save ${roll} ${RACERS[r.racer].dex>=0?'+':''}${RACERS[r.racer].dex}: saved!`);}}
   if(r.progress>=this.course.laps*LENGTH){r.progress=this.course.laps*LENGTH;r.finished=true;r.finishTime=this.time-dt+dt*Math.max(0,Math.min(1,(r.progress-old)/Math.max(.0001,speed*dt)));this.finishers.push(r);}
  }
  this.finishers.sort((a,b)=>a.finishTime-b.finishTime);
  if(this.player.finished){this.phase='finished';this.emit('finish','The finish line! And remarkably little property damage.');}
 }
 standings(){return [...this.riders].sort((a,b)=>a.finished&&b.finished?a.finishTime-b.finishTime:a.finished?-1:b.finished?1:b.progress-a.progress);}
}
