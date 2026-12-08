import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
const root=new URL('../public/horoscope/',import.meta.url);
let files=null;
try { await Promise.all(['index.html','boot.mjs','prediction-synthesis.js'].map(x=>access(new URL(x,root)))); files=await Promise.all(['index.html','boot.mjs','prediction-synthesis.js'].map(x=>readFile(new URL(x,root),'utf8'))); } catch {}
test('V2 is not wired into the Horoscope production boot path',{skip:!files},()=>{for(const source of files)assert.doesNotMatch(source,/prediction-v2\//i);});
test('V1 synthesis engine remains v262',{skip:!files},()=>{const v1=files[2];assert.match(v1,/smv-deterministic-synthesis-v262/);assert.match(v1,/function synthesize\(kind,evidence\)/);});
