import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {refresh} from './pipeline-core.mjs';
const out=path.join(path.dirname(fileURLToPath(import.meta.url)),'data.json');
let previous={metrics:[]}; try{previous=JSON.parse(await fs.readFile(out,'utf8'))}catch{}
const result=await refresh(previous);
await fs.mkdir(path.dirname(out),{recursive:true});
await fs.writeFile(out,JSON.stringify(result,null,2)+'\n');
console.log('Updated',result.metrics.length,'metrics');

