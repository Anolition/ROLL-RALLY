export const TRACKS={
 wildwood:{name:'Moss & Misrule',bpm:148,root:196,melody:[0,7,12,9,7,4,2,7,0,4,7,12,14,12,7,4],progression:[0,5,7,5],voice:'triangle',bass:'sawtooth'},
 sky:{name:'The High Road',bpm:158,root:220,melody:[12,16,19,16,14,12,9,7,9,12,16,21,19,16,14,12],progression:[0,7,9,5],voice:'sine',bass:'triangle'},
 ember:{name:'Ash & Thunder',bpm:166,root:146.83,melody:[0,3,7,10,12,10,7,3,5,8,12,15,17,15,12,8],progression:[0,8,5,7],voice:'sawtooth',bass:'square'},
 frost:{name:'Blue Hour Chase',bpm:152,root:174.61,melody:[0,7,12,16,14,12,9,7,4,9,12,16,19,16,12,9],progression:[0,5,9,7],voice:'sine',bass:'triangle'}
};
export const SPELL_VOICES={'Magic Missile':'square','Thunderwave':'sawtooth','Haste':'triangle','Critical Surge':'triangle','Ward':'sine','Blink':'sine','Enlarge':'sawtooth','Reduce':'sine','Immovable Rod':'triangle','Grease':'sawtooth','Wild Magic':'square'};
export const SPELL_TONES={'Magic Missile':[659,784,1047,1319],'Thunderwave':[110,146.83,220],'Haste':[392,494,587,784],'Critical Surge':[523,659,784,1047],'Ward':[349,440,523],'Blink':[880,1320,1760],'Enlarge':[196,247,294],'Reduce':[1047,784,659],'Immovable Rod':[147,220],'Grease':[262,196,131],'Wild Magic':[277,415,622,932]};
const MENU_MELODY=[0,7,12,14,12,7,4,7,0,4,9,12,9,7,4,2];
const chordRatios=[1,1.25,1.5,2];

export class RallyAudio{
 constructor(settings){this.settings=settings;this.context=null;this.mode='menu';this.course='wildwood';this.step=0;this.timer=null;this.next=0;this.ready=false;}
 async start(){
  if(!this.context){
   const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)return false;
   try{
    this.context=new AC();const c=this.context;this.music=c.createGain();this.fx=c.createGain();this.master=c.createDynamicsCompressor();this.master.threshold.value=-17;this.master.knee.value=18;this.master.ratio.value=3;this.master.attack.value=.004;this.master.release.value=.18;this.music.connect(this.master);this.fx.connect(this.master);this.master.connect(c.destination);
    const reverb=c.createConvolver(),wet=c.createGain(),impulse=c.createBuffer(2,Math.round(c.sampleRate*1.25),c.sampleRate);for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3.2);}reverb.buffer=impulse;wet.gain.value=.17;this.music.connect(reverb);reverb.connect(wet);wet.connect(this.master);
    const noise=c.createBuffer(1,Math.ceil(c.sampleRate*.35),c.sampleRate),data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;this.noise=noise;this.apply();this.next=c.currentTime+.08;this.timer=setInterval(()=>this.schedule(),60);
   }catch(error){this.context=null;console.warn('Audio is unavailable in this browser.',error);return false;}
  }
  try{await this.context.resume();this.ready=this.context.state==='running';return this.ready;}catch{return false;}
 }
 apply(){if(!this.context)return;const t=this.context.currentTime;this.music.gain.setTargetAtTime(this.settings.music/100*.17,t,.09);this.fx.gain.setTargetAtTime(this.settings.sfx/100*.26,t,.06);}
 note(freq,at,duration,volume=.2,type='sine',bus=this.music,options={}){
  const c=this.context;if(!c||!Number.isFinite(freq)||freq<20||freq>12000)return;const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=['sine','square','sawtooth','triangle'].includes(type)?type:'sine';o.frequency.setValueAtTime(freq,at);if(options.endFreq)o.frequency.exponentialRampToValueAtTime(Math.max(20,options.endFreq),at+duration);if(options.detune)o.detune.setValueAtTime(options.detune,at);f.type=options.filterType||'lowpass';f.frequency.setValueAtTime(options.cutoff||(['sawtooth','square'].includes(type)?1900:4300),at);f.Q.value=options.q||.5;o.connect(f);f.connect(g);g.connect(bus);const attack=options.attack??.012;g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+Math.max(attack+.02,duration));o.start(at);o.stop(at+duration+.03);
 }
 bell(freq,at,duration=.42,volume=.12,bus=this.music){const c=this.context;if(!c)return;for(const [partial,level,decay]of [[1,1,1],[2.76,.28,.56],[5.4,.1,.29]])this.note(freq*partial,at,duration*decay,volume*level,'sine',bus,{attack:.003,cutoff:7000});}
 drum(at,kind='kick',bus=this.music){const c=this.context;if(!c)return;if(kind==='kick'||kind==='tom'){const o=c.createOscillator(),g=c.createGain();o.type=kind==='kick'?'sine':'triangle';o.frequency.setValueAtTime(kind==='kick'?155:180,at);o.frequency.exponentialRampToValueAtTime(kind==='kick'?42:72,at+(kind==='kick'?.13:.19));g.gain.setValueAtTime(kind==='kick'?.5:.23,at);g.gain.exponentialRampToValueAtTime(.0001,at+(kind==='kick'?.22:.28));o.connect(g);g.connect(bus);o.start(at);o.stop(at+.3);return;}
  const noise=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();noise.buffer=this.noise;f.type=kind==='hat'?'highpass':'bandpass';f.frequency.value=kind==='hat'?7200:kind==='snare'?1550:900;f.Q.value=kind==='snare'?.7:1.2;g.gain.setValueAtTime(kind==='hat'?.085:kind==='snare'?.19:.13,at);g.gain.exponentialRampToValueAtTime(.0001,at+(kind==='hat'?.055:kind==='snare'?.17:.24));noise.connect(f);f.connect(g);g.connect(bus);noise.start(at);noise.stop(at+.27);
 }
 scrape(at,duration=.22,amount=.16){const c=this.context;if(!c||!this.noise)return;const n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();n.buffer=this.noise;f.type='bandpass';f.frequency.setValueAtTime(1600,at);f.frequency.exponentialRampToValueAtTime(390,at+duration);f.Q.value=1.5;g.gain.setValueAtTime(amount,at);g.gain.exponentialRampToValueAtTime(.0001,at+duration);n.connect(f);f.connect(g);g.connect(this.fx);n.start(at);n.stop(at+duration+.01);}
 schedule(){const c=this.context;if(!c||c.state!=='running'){if(c)this.next=c.currentTime+.1;return;}const racing=this.mode==='race',track=TRACKS[this.course]||TRACKS.wildwood,barBeat=60/(racing?track.bpm:106),tick=barBeat/4;if(this.next<c.currentTime)this.next=c.currentTime+.035;
  while(this.next<c.currentTime+.22){const n=this.step++,bar=Math.floor(n/16)%4,beat=n%16,root=racing?track.root*Math.pow(2,track.progression[bar]/12):[196,174.61,220,164.81][bar],melody=racing?track.melody:MENU_MELODY,arp=[1,1.25,1.5,2,1.5,1.25,1.75,1.5];
   if(beat===0){const low=racing?track.root/2:98;this.note(root, this.next,barBeat*3.7,racing?.045:.035,'sawtooth',this.music,{cutoff:520});this.note(root*1.5,this.next,barBeat*3.4,.035,'triangle',this.music,{cutoff:1100});for(const ratio of chordRatios.slice(0,racing?3:2))this.note(root*ratio,this.next,barBeat*2.7,racing?.025:.025,'triangle',this.music,{cutoff:2100});this.note(low,this.next,barBeat*1.5,racing?.17:.08,track.bass||'triangle',this.music,{cutoff:360});}
   if(beat%2===0){const semi=melody[(Math.floor(beat/2)+bar*3)%melody.length],freq=(racing?track.root:196)*Math.pow(2,semi/12);this.note(freq,this.next,racing?barBeat*.72:barBeat*1.28,racing?.12:.105,track.voice||'sine',this.music,{cutoff:racing?3400:2800,attack:.018});if(beat%4===2)this.note(freq*1.5,this.next,barBeat*.46,.046,'triangle',this.music,{cutoff:2600});}
   if(beat===4||beat===12){const semi=melody[(Math.floor(beat/2)+bar*3+2)%melody.length];this.bell((racing?track.root:196)*Math.pow(2,(semi+12)/12),this.next,.48,racing?.065:.048);}
   if(racing){if([0,4,8,12].includes(beat))this.drum(this.next,'kick');if([4,12].includes(beat))this.drum(this.next,'snare');if(beat%2===0)this.drum(this.next,'hat');if((this.course==='ember'&&[6,14].includes(beat))||(this.course==='wildwood'&&beat===10))this.drum(this.next,'tom');if(this.course==='wildwood'&&[6,14].includes(beat))this.bell(root*3,this.next,.2,.05);if(this.course==='sky'&&beat===14)this.bell(root*4,this.next,.65,.075);if(this.course==='frost'&&beat===10)this.bell(root*3.5,this.next,.7,.055);if(this.course==='ember'&&beat===2)this.note(root*3,this.next,.18,.07,'square',this.music,{cutoff:1200});}
   else if(beat===0||beat===8)this.drum(this.next,'tom');
   this.next+=tick;
  }
 }
 effect(kind,item,roll){if(!this.context)return;const t=this.context.currentTime;
  if(kind==='go'){this.horn(t);return;}
  if(kind==='cast'&&SPELL_TONES[item]){const notes=SPELL_TONES[item],step=item==='Blink'?.035:item==='Grease'?.045:item==='Wild Magic'?.027:item==='Immovable Rod'?.13:item==='Thunderwave'?.085:.06,duration=item==='Thunderwave'?.42:item==='Ward'?.36:item==='Immovable Rod'?.3:.19,volume=item==='Thunderwave'?.38:.25;notes.forEach((f,i)=>this.note(f,t+i*step,duration,volume,SPELL_VOICES[item]||'triangle',this.fx,{cutoff:item==='Grease'?950:5100,attack:item==='Thunderwave'?.03:.008}));if(item==='Thunderwave'||item==='Wild Magic')this.scrape(t,.28,.15);return;}
  if(kind==='roll-result'&&(roll===20||roll===1)){const notes=roll===20?[392,494,587,784,988,1175]:[294,277,196,147];notes.forEach((f,i)=>this.bell(f,t+i*.075,.55,roll===20?.2:.16,this.fx));if(roll===1)this.drum(t,'tom',this.fx);return;}
  if(kind==='pickup'){this.bell(784,t,.34,.24,this.fx);this.bell(1175,t+.065,.42,.18,this.fx);return;}
  if(kind==='boost'||kind==='trick'){this.note(kind==='boost'?180:260,t,.38,.25,'sawtooth',this.fx,{endFreq:kind==='boost'?980:1560,cutoff:3300});this.bell(kind==='boost'?880:1047,t+.07,.55,.14,this.fx);this.scrape(t,.2,.1);return;}
  if(kind==='drift-start'){this.scrape(t,.3,.2);this.note(92,t,.2,.12,'triangle',this.fx,{endFreq:138,cutoff:500});return;}
  if(kind==='drift-fail'||kind==='hit'){this.drum(t,'tom',this.fx);this.scrape(t,.13,.16);this.note(kind==='hit'?80:115,t,.2,.16,'sawtooth',this.fx,{endFreq:45,cutoff:700});return;}
  if(kind==='finish'){[392,494,587,784].forEach((f,i)=>this.bell(f,t+i*.09,.7,.17,this.fx));return;}
  if(kind==='roll-result'){[523,659,784].forEach((f,i)=>this.note(f,t+i*.07,.22,.17,'triangle',this.fx));return;}
  if(kind==='click'){this.note(740,t,.055,.08,'square',this.fx,{cutoff:1300});return;}
  if(kind==='cast'){this.note(600,t,.18,.18,'triangle',this.fx);return;}
 }
 horn(t){const c=this.context;if(!c)return;for(const [multiple,volume]of [[1,.33],[2,.2],[3,.12],[4,.055],[5,.025]]){const o=c.createOscillator(),gain=c.createGain(),filter=c.createBiquadFilter();o.type=multiple%2?'sawtooth':'triangle';o.frequency.setValueAtTime(116*multiple,t);o.frequency.exponentialRampToValueAtTime(174*multiple,t+.18);o.frequency.linearRampToValueAtTime(164*multiple,t+.82);o.detune.setValueAtTime(multiple%2?-5:5,t);filter.type='lowpass';filter.frequency.value=multiple<3?1200:2500;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(volume,t+.07);gain.gain.setValueAtTime(volume*.76,t+.7);gain.gain.exponentialRampToValueAtTime(.0001,t+1.08);o.connect(filter);filter.connect(gain);gain.connect(this.fx);o.start(t);o.stop(t+1.12);}this.drum(t,'tom',this.fx);this.drum(t+.18,'tom',this.fx);}
 trackName(){return this.mode==='race'?TRACKS[this.course]?.name:'The Arcane Grand Prix';}
 setMode(mode,course=this.course){if(mode!==this.mode||course!==this.course){this.step=0;this.next=this.context?this.context.currentTime+.1:0;}this.mode=mode;this.course=course;}
}
