import * as T from './vendor/three.module.js';
import {RACERS} from './core.js';
const gold=new T.MeshStandardMaterial({color:0xd8b16b,metalness:.65,roughness:.35});
const dark=new T.MeshStandardMaterial({color:0x19333a,roughness:.55});
function mesh(geometry,material,x=0,y=0,z=0){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;}
export function createWisp(type='fire',mount='shield'){
 const r=RACERS[type],g=new T.Group();g.name=r.name+' Wisp';
 const bodyMat=new T.MeshStandardMaterial({color:r.color,emissive:r.color,emissiveIntensity:.27,roughness:.3,metalness:.12});
 const pale=new T.MeshStandardMaterial({color:0xfff7d5,emissive:0xfff3bb,emissiveIntensity:.5,roughness:.25});
 const body=new T.Group();body.name='Animated spirit';g.add(body);
 let shape;
 if(type==='earth'){shape=new T.IcosahedronGeometry(.83,1);}
 else{const points=type==='fire'?[[.12,-.65],[.45,-.55],[.68,-.3],[.8,0],[.72,.4],[.44,.75],[.3,1.05],[.09,1.6],[.02,1.8]]:type==='water'?[[.05,-.75],[.5,-.55],[.78,-.1],[.75,.35],[.5,.75],[.23,1.1],[.01,1.4]]:[[.1,-.55],[.55,-.4],[.76,0],[.65,.45],[.32,.8],[.14,1.15],[.01,1.35]];shape=new T.LatheGeometry(points.map(([a,b])=>new T.Vector2(a,b)),24);}
 body.add(mesh(shape,bodyMat,0,1.6,0));
 for(const sign of [-1,1]){
  const eye=mesh(new T.SphereGeometry(.15,12,8),dark,sign*.27,1.73,.68);eye.scale.set(1,1.3,.45);body.add(eye);
  body.add(mesh(new T.SphereGeometry(.055,8,6),pale,sign*.27+.03,1.79,.755));
  const hand=mesh(type==='earth'?new T.IcosahedronGeometry(.2,0):new T.SphereGeometry(.19,12,8),bodyMat,sign*1.02,1.15,.12);hand.name=sign===1?'right-hand':'left-hand';body.add(hand);
 }
 const smile=mesh(new T.TorusGeometry(.15,.035,6,14,Math.PI),dark,0,1.4,.73);smile.rotation.z=Math.PI;body.add(smile);
 if(type==='fire'){for(let i=0;i<3;i++){const f=mesh(new T.ConeGeometry(.2,.75,7),bodyMat,(i-1)*.5,2.45,.05);f.rotation.z=(i-1)*-.32;body.add(f);}}
 if(type==='wind'){for(let i=0;i<2;i++){const ring=mesh(new T.TorusGeometry(.9+i*.12,.045,6,36),pale,0,1.65+i*.35,0);ring.rotation.x=Math.PI*.5;ring.rotation.z=.3+i*.3;body.add(ring);}}
 if(type==='earth'){for(let i=0;i<4;i++){const crystal=mesh(new T.ConeGeometry(.18,.55,5),gold,(i-1.5)*.28,2.4,.05);body.add(crystal);}body.add(mesh(new T.BoxGeometry(.22,.12,.06),pale,0,1.72,.82));}
 const board=new T.Group();board.name=mount==='broom'?'Runic broom':'Rune shield';g.add(board);
 if(mount==='shield'){
  const plate=mesh(new T.CylinderGeometry(1.05,.95,.15,6),new T.MeshStandardMaterial({color:0x345864,metalness:.55,roughness:.45}),0,.28,0);plate.scale.z=1.35;board.add(plate);
  const rim=mesh(new T.TorusGeometry(.97,.06,6,6),gold,0,.4,0);rim.rotation.x=Math.PI/2;rim.scale.y=1.35;board.add(rim);
  const rune=mesh(new T.TorusGeometry(.47,.035,5,3),pale,0,.41,.08);rune.rotation.x=Math.PI/2;board.add(rune);
 }else{
  const wood=new T.MeshStandardMaterial({color:0x78573c,roughness:.85});
  const shaft=mesh(new T.CylinderGeometry(.065,.08,3.5,8),wood,0,.4,0);shaft.rotation.x=Math.PI/2;board.add(shaft);
  const bristle=mesh(new T.ConeGeometry(.47,1.1,9),gold,0,.42,-1.4);bristle.rotation.x=Math.PI/2;board.add(bristle);
  for(let i=0;i<3;i++){const ring=mesh(new T.TorusGeometry(.2,.055,5,12),gold,0,.4,-.8+i*.3);board.add(ring);}
 }
 const glow=new T.Mesh(new T.CircleGeometry(1.3,32),new T.MeshBasicMaterial({color:r.color,transparent:true,opacity:.12,depthWrite:false}));glow.rotation.x=-Math.PI/2;glow.position.y=.02;g.add(glow);
 const motes=new T.Group();motes.name='Orbiting magic';g.add(motes);for(let i=0;i<9;i++){const spark=mesh(new T.OctahedronGeometry(.05+(i%3)*.025),pale);motes.add(spark);}
 const ward=new T.Mesh(new T.SphereGeometry(1.5,20,12),new T.MeshBasicMaterial({color:0x83dce7,transparent:true,opacity:.15,wireframe:true,depthWrite:false}));ward.position.y=1.4;ward.visible=false;ward.name='Ward bubble';g.add(ward);g.userData={body,motes,element:type,board,ward};return g;
}
export function animateWisp(g,time,boost=false){const {body,motes}=g.userData;body.position.y=Math.sin(time*2.5)*.12;body.rotation.z=Math.sin(time*1.4)*.05;motes.children.forEach((p,i)=>{const a=time*.8+i*2.4;p.position.set(Math.sin(a)*1.25,.4+(i%5)*.55,Math.cos(a)*1.25);p.scale.setScalar(boost?1.7:1);});}
export function createArch(accent=0xe9b965){const g=new T.Group();g.name='Rally stone gateway';const stone=new T.MeshStandardMaterial({color:0x969285,roughness:.94});for(const sign of [-1,1]){g.add(mesh(new T.BoxGeometry(1.7,7,1.8),stone,sign*7,3.5,0));g.add(mesh(new T.BoxGeometry(2.3,.5,2.2),gold,sign*7,6.6,0));}g.add(mesh(new T.BoxGeometry(15.8,1.2,1.8),stone,0,7.6,0));for(let i=-5;i<=5;i+=2){const banner=mesh(new T.BoxGeometry(.8,1.5,.1),new T.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:.2}),i,6.4,.95);g.add(banner);}return g;}
export function createCrystal(color=0x65d6ff){const g=new T.Group();g.name='Arcane crystal';const mat=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.5,roughness:.3,metalness:.2});g.add(mesh(new T.OctahedronGeometry(1,0),mat,0,1,0));return g;}
export function createTower(accent=0xe9b965,roofColor=0x3a5d62,height=25){const g=new T.Group();g.name='Lanternwatch tower';const stone=new T.MeshStandardMaterial({color:0xb0aaa0,roughness:.9});g.add(mesh(new T.CylinderGeometry(3,3.6,height,8),stone,0,height/2,0));g.add(mesh(new T.ConeGeometry(4.1,8,8),new T.MeshStandardMaterial({color:roofColor,roughness:.8}),0,height+4,0));for(let j=0;j<4;j++){const window=mesh(new T.BoxGeometry(.7,1.7,.1),new T.MeshBasicMaterial({color:accent}),Math.sin(j*Math.PI/2)*3.05,height*.65,Math.cos(j*Math.PI/2)*3.05);window.rotation.y=j*Math.PI/2;g.add(window);}return g;}
export function createTree(){const g=new T.Group();g.name='Lanternwood pine';const wood=new T.MeshStandardMaterial({color:0x56453a,roughness:1}),leaf=new T.MeshStandardMaterial({color:0x315c35,roughness:1,flatShading:true});g.add(mesh(new T.CylinderGeometry(.3,.55,7,5),wood,0,3.5,0));g.add(mesh(new T.ConeGeometry(4,9,7),leaf,0,8,0));g.add(mesh(new T.ConeGeometry(3,7,7),leaf,0,11,0));return g;}
export function createLantern(accent=0xe9b965){const g=new T.Group();g.name='Arcane track lantern';g.add(mesh(new T.CylinderGeometry(.08,.12,3.5,6),dark,0,1.7,0));g.add(mesh(new T.OctahedronGeometry(.43),new T.MeshStandardMaterial({color:accent,emissive:accent,emissiveIntensity:1.4}),0,3.7,0));return g;}
