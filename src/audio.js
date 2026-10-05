export class RallyAudio{
 constructor(settings){this.settings=settings;this.context=null;this.mode='menu';this.step=0;this.timer=null;this.next=0;}
 async start(){if(!this.context){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.context=new AC();const c=this.context;this.music=c.createGain();this.fx=c.createGain();this.music.connect(c.destination);this.fx.connect(c.destination);const reverb=c.createConvolver(),wet=c.createGain(),impulse=c.createBuffer(2,c.sampleRate*1.8,c.sampleRate);for(let ch=0;ch<2;ch++){const data=impulse.getChannelData(ch);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,3);}reverb.buffer=impulse;wet.gain.value=.28;this.music.connect(reverb);reverb.connect(wet);wet.connect(c.destination);this.apply();this.next=c.currentTime+.1;this.timer=setInterval(()=>this.schedule(),100);}await this.context.resume();}
 apply(){if(!this.context)return;this.music.gain.setTargetAtTime(this.settings.music/100*.17,this.context.currentTime,.1);this.fx.gain.setTargetAtTime(this.settings.sfx/100*.25,this.context.currentTime,.1);}
 note(freq,at,duration,volume=.2,type='sine',bus=this.music){const c=this.context;if(!c)return;const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=type;o.frequency.value=freq;f.type='lowpass';f.frequency.value=type==='sawtooth'?650:2500;o.connect(f);f.connect(g);g.connect(bus);g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(volume,at+.035);g.gain.exponentialRampToValueAtTime(.001,at+duration);o.start(at);o.stop(at+duration+.05);}
 schedule(){const c=this.context;if(c.state!=='running'){this.next=c.currentTime+.1;return;}const beat=this.mode==='race'?60/124/2:60/90/2;
  if(this.next<c.currentTime)this.next=c.currentTime+.05;
  while(this.next<c.currentTime+.3){const n=this.step++,bar=Math.floor(n/8)%4,roots=[146.83,130.81,174.61,130.81],root=roots[bar],arp=[1,1.5,2,2.5,3,2.5,2,1.5];this.note(root*arp[n%8],this.next,.65,.23,'triangle');
   if(n%8===0){this.note(root/2,this.next,beat*8,.22,'sine');this.note(root,this.next,beat*7,.1,'sawtooth');this.note(root*1.5,this.next,beat*7,.07,'sawtooth');}
   const melody=[0,0,7,9,12,9,7,5,3,5,7,0,0,3,5,7,9,12,14,12,9,7,5,3,5,7,9,7,5,3,2,0];if(n%2===0){const semitone=melody[Math.floor(n/2)%32];this.note(293.66*Math.pow(2,semitone/12),this.next,beat*2.5,.12,'sine');}
   if(this.mode==='race'&&n%2===0)this.note(n%4===0?65:125,this.next,.12,.35,'triangle');this.next+=beat;}
 }
 effect(kind){if(!this.context)return;const c=this.context,t=c.currentTime;const notes=kind==='pickup'?[440,554,659]:kind==='cast'?[300,600,900]:kind==='hit'?[100,70]:kind==='finish'?[392,494,587,784]:kind==='go'?[440,880]:[600];notes.forEach((f,i)=>this.note(f,t+i*.065,.2,.3,'triangle',this.fx));}
 setMode(mode){this.mode=mode;}
}
