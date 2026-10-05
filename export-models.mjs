import { mkdir, writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {RACERS,MOUNTS} from './src/core.js';
import { createWisp, createArch, createCrystal, createTower, createTree, createLantern, createHouse, createBulwark } from './dist/models.js';
class NodeFileReader { readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});} readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:application/octet-stream;base64,'+Buffer.from(result).toString('base64');this.onloadend?.();});} }
globalThis.FileReader=NodeFileReader;
await mkdir('dist/models',{recursive:true});
for(const type of Object.keys(RACERS))for(const {id:mount} of MOUNTS){const model=createWisp(type,mount);model.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true});await writeFile(`dist/models/${type}-${mount}.glb`,Buffer.from(data));}
for(const [name,model] of [['stone-gateway',createArch()],['arcane-crystal',createCrystal()],['watchtower',createTower()],['pine-tree',createTree()],['track-lantern',createLantern()],['timbered-cottage',createHouse()],['castle-bulwark',createBulwark()]]){model.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(model,{binary:true});await writeFile(`dist/models/${name}.glb`,Buffer.from(data));}
console.log('Exported thirty-two racers and seven reusable environment models.');
