// Regression coverage for the audited SMV Horoscope marriage-matching fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
function load(path, language='ta') {
  const s = read(path).trimEnd();
  const names = [...new Set([...s.matchAll(/^\s{0,2}(?:async\s+)?function\s+(\w+)\s*\(/gm)].map(m => m[1]))];
  const src = s.slice(0, -5) + '\n;try{window.__MMX={' + names.join(',') + '};}catch(e){window.__MMX_ERR=String(e)}\n})();\n';
  const el = () => ({style:{},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false;}},appendChild(){},setAttribute(){},getAttribute(){return null;},addEventListener(){},querySelector(){return null;},querySelectorAll(){return [];},innerHTML:'',textContent:'',children:[]});
  const doc = {getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],createElement:()=>el(),documentElement:{lang:language,dataset:{},getAttribute:()=>language,setAttribute(){}},readyState:'complete',addEventListener(){},body:el(),head:el()};
  const win = {document:doc,localStorage:{getItem:()=>null,setItem(){},removeItem(){}},sessionStorage:{getItem:()=>null,setItem(){},removeItem(){}},navigator:{language},location:{search:'',hash:'',href:'http://localhost/',pathname:'/'},addEventListener(){},removeEventListener(){},dispatchEvent(){},CustomEvent:class{},Event:class{},setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},requestAnimationFrame:()=>0,matchMedia:()=>({matches:false,addEventListener(){}}),structuredClone,console,fetch:()=>Promise.reject(new Error('no network')),URLSearchParams,Intl};
  win.window=win;win.self=win;win.globalThis=win;
  vm.runInContext(src,vm.createContext(win));
  assert.ok(win.__MMX,'Could not instrument '+path+': '+win.__MMX_ERR);
  return win.__MMX;
}
const mk = star => ({planets:[{name:'சந்திரன்',longitude:star*(360/27)+5},{name:'சூரியன்',longitude:10},{name:'செவ்வாய்',longitude:10},{name:'சுக்கிரன்',longitude:20}],lagna:{longitude:15}});
const strip = h => String(h).replace(/<[^>]+>/g,' ');
const latin = t => (t.match(/[A-Za-z][A-Za-z-]{2,}/g)||[]).filter(w=>!/^D\d+/.test(w));

test('Dina porutham matches the remainder rule for all 729 star pairs in both files',()=>{
  const pub=load('public/horoscope/marriage-matching.js'), root=load('marriage-matching.js');
  for(let b=0;b<27;b++) for(let g=0;g<27;g++){
    const d=((g-b+27)%27)+1, expected=[0,2,4,6,8].includes(d%9);
    for(const X of [pub,root]){
      const row=X.porutham(mk(b),mk(g)).rows.find(r=>r[0]==='தினம்');
      assert.equal(row[1],expected,`${b}->${g}, count ${d}`);
    }
  }
});

test('Tamil yoni names remain localized',()=>{
  const X=load('public/horoscope/marriage-matching.js');
  const row=X.porutham(mk(1),mk(9)).rows.find(r=>r[0]==='யோனி');
  assert.match(row[2],/யானை|எலி/);
  assert.deepEqual(latin(row[2]),[]);
});

test('Tamil papasamyam uses Tamil reference and house labels',()=>{
  const X=load('public/horoscope/marriage-matching.js');
  const t=strip(X.papasamyamPanel(mk(0),mk(1)));
  assert.match(t,/லக்னம்:செவ்வாய் 1-ஆம் பாவம்/);
  assert.deepEqual(latin(t),[]);
});

test('Tamil name numerology is explicitly unavailable; English spelling still calculates',()=>{
  const X=load('public/horoscope/marriage-matching.js');
  const chart=(name)=>Object.assign(mk(0),{birthName:name,birth:{date:'1992-07-31'}});
  const tamil=strip(X.numerologyPanel(chart('பிரியா'),chart('அருண்')));
  assert.match(tamil,/பெயர் எண்ணைக் கணக்கிட முடியவில்லை/);
  assert.doesNotMatch(tamil,/undefined|\b0 \(/);
  assert.deepEqual(latin(tamil),[]);
  const english=strip(X.numerologyPanel(chart('Priya'),chart('Arun')));
  assert.doesNotMatch(english,/கணக்கிட முடியவில்லை|undefined/);
});

test('English mode retains English labels',()=>{
  const X=load('public/horoscope/marriage-matching.js','en');
  const pap=strip(X.papasamyamPanel(mk(0),mk(1)));
  assert.match(pap,/Lagna:/);\n  assert.match(pap,/ H\\d+ \\(/);
  const yoni=X.porutham(mk(1),mk(9)).rows.find(r=>r[0]==='Yoni');
  assert.match(yoni[2],/Elephant \/ Rat/);
});
