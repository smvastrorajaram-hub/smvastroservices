import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const STOP_WORDS=new Set(['state','of','union','territory','district','the']);
function normalizeName(v){return String(v??'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();}
export function chooseIndiaPlaceShardKey(v){
 const first=[...normalizeName(v)][0]||'';if(/^[a-z]$/.test(first))return first;
 const cp=first.codePointAt(0)||0;return cp>=0x0B80&&cp<=0x0BFF?'ta':'other';
}
function words(v){return normalizeName(v).split(/\s+/u).filter(w=>w&&!STOP_WORDS.has(w));}
export function buildIndiaTokenShards(records){
 const shards=new Map();
 for(const row of records){
  if(!Array.isArray(row)||row.length<8||!row[0])continue;
  const fields=[row[1],row[2],row[3],...(Array.isArray(row[8])?row[8]:[])];
  const keys=new Set(fields.flatMap(v=>words(v).map(chooseIndiaPlaceShardKey)));
  for(const key of keys){if(!shards.has(key))shards.set(key,[]);shards.get(key).push(row);}
 }return shards;
}
async function main(){
 const source=path.join(root,'public/horoscope/offline/places');
 const manifest=JSON.parse(await readFile(path.join(source,'india-manifest.json'),'utf8'));
 const unique=new Map();
 for(const key of Object.keys(manifest.shards||{}).sort()){
  const meta=manifest.shards[key],rows=JSON.parse(await readFile(path.join(source,'india',meta.file),'utf8'));
  for(const row of rows)if(Array.isArray(row)&&row.length>=8&&row[0])unique.set(String(row[0]),row);
 }
 if(unique.size!==Number(manifest.records))throw new Error('India source place count mismatch: expected '+manifest.records+', found '+unique.size);
 const shards=buildIndiaTokenShards([...unique.values()]);
 const output=path.resolve(process.argv[2]||'smvhoroscopeproduction/build/generated/offlinePlaceAssets');
 const directory=path.join(output,'native','places','india');await mkdir(directory,{recursive:true});
 const metadata={};let compressedBytes=0;
 for(const [key,rows] of [...shards.entries()].sort(([a],[b])=>a.localeCompare(b))){
  const file=key+'.json.gz',bytes=gzipSync(Buffer.from(JSON.stringify(rows)),{level:9});
  await writeFile(path.join(directory,file),bytes);compressedBytes+=bytes.length;
  metadata[key]={file,records:rows.length,bytes:bytes.length};
 }
 const next={version:3,source:manifest.source||'GeoNames IN.txt',records:unique.size,
  license:manifest.license||'CC BY 4.0',index:'all-word-tokens-by-first-character',compressedBytes,shards:metadata};
 await writeFile(path.join(output,'native','places','india-manifest.json'),JSON.stringify(next,null,2)+'\n');
 console.log('Prepared India multi-token index: '+unique.size+' unique records, '+shards.size+' gzip shards, '+compressedBytes+' bytes.');
}
const isMain=process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain)main().catch(e=>{console.error(e);process.exitCode=1;});
