import {applyAO,exportAO} from './ao.js';
import {batch,exportWorld,exportAudit} from './assemble.js';
import {stage} from './kit.js';
import {building} from './building.js';
import {interior} from './interior.js';
import {landscape} from './landscape.js';
const frame=()=>new Promise(requestAnimationFrame);
export async function build(progress){
 progress(.08);await frame();building();
 progress(.19);await frame();const offset=stage.children.length;landscape();const after=stage.children.length;
 progress(.31);await frame();interior();
 if(location.search.includes('bake'))await exportAudit(offset,after);
 progress(.44);await frame();const data=batch();
 if(location.search.includes('bake')){await exportAO(data);await exportWorld(data)}
 else await applyAO(data,.81);
 return data;
}
