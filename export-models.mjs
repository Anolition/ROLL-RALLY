import { mkdir, writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import {RACERS} from './src/core.js';
import { createWisp, createArch, createCrystal, createTower, createTree, createLantern } from './dist/models.js';
class NodeFileReader { readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});} readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:application/octet-stream;base64,'+Buffer.from(result).toString('base64');this.onloadend?.();});} }
globalThis.FileReader=NodeFileReader;
await mkdir('dist/models',{recursive:true});
for(const type of Object.keys(RACERS))for(const mount of ['shield','broom']){const model=createWisp(type,mount);model.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true});await writeFile(`dist/models/${type}-${mount}.glb`,Buffer.from(data));}
for(const [name,model] of [['stone-gateway',createArch()],['arcane-crystal',createCrystal()],['watchtower',createTower()],['pine-tree',createTree()],['track-lantern',createLantern()]]){model.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(model,{binary:true});await writeFile(`dist/models/${name}.glb`,Buffer.from(data));}
console.log('Exported sixteen racers and five reusable environment models.');
