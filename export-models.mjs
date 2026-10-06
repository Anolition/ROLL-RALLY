import { mkdir, writeFile } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createArch, createCrystal, createTower, createTree, createLantern, createHouse, createBulwark } from './dist/models.js';
class NodeFileReader { readAsArrayBuffer(blob){blob.arrayBuffer().then(result=>{this.result=result;this.onloadend?.();});} readAsDataURL(blob){blob.arrayBuffer().then(result=>{this.result='data:application/octet-stream;base64,'+Buffer.from(result).toString('base64');this.onloadend?.();});} }
globalThis.FileReader=NodeFileReader;
await mkdir('dist/models',{recursive:true});
// Wisps use a custom spirit shader and are built at runtime (wisps.js), so only scenery is exported.
for(const [name,model] of [['stone-gateway',createArch()],['arcane-crystal',createCrystal()],['watchtower',createTower()],['pine-tree',createTree()],['track-lantern',createLantern()],['timbered-cottage',createHouse()],['castle-bulwark',createBulwark()]]){model.updateMatrixWorld(true);const data=await new GLTFExporter().parseAsync(model,{binary:true});await writeFile(`dist/models/${name}.glb`,Buffer.from(data));}
console.log('Exported seven reusable environment models.');
