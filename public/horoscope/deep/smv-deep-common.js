/* SMV ASTRO - Deep prediction engine : COMMON Tamil helpers + anti-repetition Narrator. */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const C=()=>NS.core;

/* planet name forms: n nominative, g genitive, a accusative, w "with", d dative, i instrumental */
const PF={
 Su:{n:'சூரியன்',g:'சூரியனின்',a:'சூரியனை',w:'சூரியனுடன்',d:'சூரியனுக்கு',i:'சூரியனால்'},
 Mo:{n:'சந்திரன்',g:'சந்திரனின்',a:'சந்திரனை',w:'சந்திரனுடன்',d:'சந்திரனுக்கு',i:'சந்திரனால்'},
 Ma:{n:'செவ்வாய்',g:'செவ்வாயின்',a:'செவ்வாயை',w:'செவ்வாயுடன்',d:'செவ்வாய்க்கு',i:'செவ்வாயால்'},
 Me:{n:'புதன்',g:'புதனின்',a:'புதனை',w:'புதனுடன்',d:'புதனுக்கு',i:'புதனால்'},
 Ju:{n:'குரு',g:'குருவின்',a:'குருவை',w:'குருவுடன்',d:'குருவுக்கு',i:'குருவால்'},
 Ve:{n:'சுக்கிரன்',g:'சுக்கிரனின்',a:'சுக்கிரனை',w:'சுக்கிரனுடன்',d:'சுக்கிரனுக்கு',i:'சுக்கிரனால்'},
 Sa:{n:'சனி',g:'சனியின்',a:'சனியை',w:'சனியுடன்',d:'சனிக்கு',i:'சனியால்'},
 Ra:{n:'ராகு',g:'ராகுவின்',a:'ராகுவை',w:'ராகுவுடன்',d:'ராகுவுக்கு',i:'ராகுவால்'},
 Ke:{n:'கேது',g:'கேதுவின்',a:'கேதுவை',w:'கேதுவுடன்',d:'கேதுவுக்கு',i:'கேதுவால்'}
};
const RASI_LOC=['மேஷத்தில்','ரிஷபத்தில்','மிதுனத்தில்','கடகத்தில்','சிம்மத்தில்','கன்னியில்','துலாத்தில்','விருச்சிகத்தில்','தனுசில்','மகரத்தில்','கும்பத்தில்','மீனத்தில்'];
const RASI_GEN=['மேஷத்தின்','ரிஷபத்தின்','மிதுனத்தின்','கடகத்தின்','சிம்மத்தின்','கன்னியின்','துலாத்தின்','விருச்சிகத்தின்','தனுசின்','மகரத்தின்','கும்பத்தின்','மீனத்தின்'];
const RASI_ACC=['மேஷத்தை','ரிஷபத்தை','மிதுனத்தை','கடகத்தை','சிம்மத்தை','கன்னியை','துலாத்தை','விருச்சிகத்தை','தனுசை','மகரத்தை','கும்பத்தை','மீனத்தை'];
const RASI_ABL=RASI_LOC.map(x=>x.replace(/ில்$/,'ிலிருந்து'));
const HOUSE_THEME=[null,
 'உடல்நலம், சுயமுயற்சி, தனித்தன்மை','குடும்பம், சேமிப்பு, பேச்சு, வருமானம்','முயற்சி, துணிவு, தகவல் தொடர்பு, இளைய சகோதரர்','வீடு, கல்வி, மன அமைதி, தாய் வழி ஆதரவு','புத்தி, படைப்பாற்றல், பூர்வ புண்ணியம், குழந்தைகள்','போட்டி, கடன், நோய், சேவை','கூட்டாளிகள், வாடிக்கையாளர், திருமணம்','மறைவான விஷயங்கள், திடீர் மாற்றம், ஆராய்ச்சி','பாக்கியம், உயர்கல்வி, குருமார், தந்தை','தொழில், பதவி, சமூக நிலை','லாபம், நட்பு வட்டம், மூத்த சகோதரர்','செலவு, வெளிநாடு, தனிமை, ஓய்வு'];
const MONTHS=['ஜனவரி','பிப்ரவரி','மார்ச்','ஏப்ரல்','மே','ஜூன்','ஜூலை','ஆகஸ்ட்','செப்டம்பர்','அக்டோபர்','நவம்பர்','டிசம்பர்'];

const planet=(k,f)=>f==='abl'?PF[k].g.replace(/ின்$/,'ிலிருந்து'):PF[k][f||'n'];
const theme=(h,i)=>{const a=HOUSE_THEME[h].split(', ');return i===0?a.slice(0,2).join(', '):(a.slice(2).join(', ')||a[a.length-1])};
const rasi=s=>C().RASI[s];
const hLoc=h=>h===1?'லக்னத்தில்':h+'-ஆம் வீட்டில்';
const hNom=h=>h===1?'லக்னம்':h+'-ஆம் வீடு';
const hGen=h=>h===1?'லக்னத்தின்':h+'-ஆம் வீட்டின்';
const hAcc=h=>h===1?'லக்னத்தை':h+'-ஆம் வீட்டை';
const hDat=h=>h===1?'லக்னத்துக்கு':h+'-ஆம் வீட்டுக்கு';
function dateTa(ms,mode){const d=new Date(ms);const m=MONTHS[d.getUTCMonth()],y=d.getUTCFullYear();return mode==='full'?`${d.getUTCDate()} ${m} ${y}`:`${y} ${m}`}
function span(a,b,mode){return `${dateTa(a,mode)} முதல் ${dateTa(b,mode)} வரை`}
function ageTa(M,ms){return Math.max(0,Math.round(C().ageAt(M,ms)))}
function joinTa(list,last){list=list.filter(Boolean);if(list.length<=1)return list[0]||'';return list.slice(0,-1).join(', ')+' '+(last||'மற்றும்')+' '+list[list.length-1]}
const planetsTa=(ks,f)=>joinTa(ks.map(k=>planet(k,f||'n')));

/* simple deterministic hash for stable variant choice */
function hash(s){let h=2166136261;s=String(s);for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function words(s){return String(s).replace(/[“”"'‘’(),.;:!?।॥—–\-\/\[\]]/g,' ').split(/\s+/).filter(Boolean)}

/* Narrator: keeps a ledger of every sentence / opener / 4-gram already emitted in a report. */
class Narrator{
  constructor(seed){this.seed=String(seed||'');this.sent=new Set();this.open=new Map();this.gram=new Map();this.used=new Map();this.skip=new Set()}
  key(s){return words(s).join(' ').toLowerCase()}
  openerOf(s){return words(s).slice(0,2).join(' ')}
  grams(s){const w=words(s),o=[];for(let i=0;i+3<w.length;i++)o.push(w.slice(i,i+4).join(' '));return o}
  /* cost of emitting sentence s: lower is better; Infinity if exact duplicate */
  cost(s){const k=this.key(s);if(this.sent.has(k))return Infinity;let c=0;
    const op=this.openerOf(s);c+=(this.open.get(op)||0)*3;
    for(const g of this.grams(s)){if(this.skip.has(g))continue;c+=(this.gram.get(g)||0)*2}
    return c}
  commit(s){this.sent.add(this.key(s));const op=this.openerOf(s);this.open.set(op,(this.open.get(op)||0)+1);for(const g of this.grams(s))this.gram.set(g,(this.gram.get(g)||0)+1);return s}
  /* choose the freshest variant; ties resolved by stable hash of (seed,id) */
  pick(id,variants){
    variants=variants.filter(Boolean);if(!variants.length)return '';
    const base=hash(this.seed+'|'+id);let best=null,bc=Infinity;
    for(let i=0;i<variants.length;i++){const v=variants[(base+i)%variants.length],c=this.cost(v)+i*0.01;if(c<bc){bc=c;best=v}}
    return this.commit(best==null?variants[0]:best);
  }
  /* register fact tokens that are legitimately repeated (planet names, numbers) */
  allow(text){for(const g of this.grams(text))this.skip.add(g)}
  /* emit several sentences, each from its own variants list; returns joined paragraph */
  para(items){const out=[];for(const it of items){if(!it)continue;const s=Array.isArray(it)?this.pick(it[0],it.slice(1)):this.commit(String(it));if(s)out.push(s)}return out.join(' ')}
}

/* Report-level repetition audit : repeated 5-word sequences and identical sentence openers. */
function audit(paragraphs,opts){
  opts=opts||{};const n=opts.n||5,all=[];
  for(const p of paragraphs)all.push(...String(p).split(/(?<=[.!?।])\s+/));
  const gram=new Map(),open=new Map();let sentences=0;
  for(const s of all){const w=words(s);if(w.length<4)continue;sentences++;
    const o=w.slice(0,2).join(' ');open.set(o,(open.get(o)||0)+1);
    const seen=new Set();for(let i=0;i+n-1<w.length;i++){const g=w.slice(i,i+n).join(' ');if(seen.has(g))continue;seen.add(g);gram.set(g,(gram.get(g)||0)+1)}}
  const repGrams=[...gram.entries()].filter(([g,c])=>c>1).sort((a,b)=>b[1]-a[1]);
  const repOpen=[...open.entries()].filter(([g,c])=>c>2).sort((a,b)=>b[1]-a[1]);
  const wc=new Map();for(const s of all)for(const w of words(s))if(w.length>=5)wc.set(w,(wc.get(w)||0)+1);
  const topWords=[...wc.entries()].sort((a,b)=>b[1]-a[1]).slice(0,12);
  return {sentences,repeatedFiveGrams:repGrams.length,repGrams:repGrams.slice(0,25),repeatedOpeners:repOpen.length,repOpen:repOpen.slice(0,15),topWords};
}

NS.common={theme,PF,RASI_LOC,RASI_GEN,RASI_ACC,RASI_ABL,HOUSE_THEME,MONTHS,planet,rasi,hLoc,hNom,hGen,hAcc,hDat,dateTa,span,ageTa,joinTa,planetsTa,hash,words,Narrator,audit};
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
