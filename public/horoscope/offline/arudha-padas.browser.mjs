// Shared sign-only BPHS Arudha Pada calculator for Basic D1 and Advanced Analysis.
const OWN={சூரியன்:[4],சந்திரன்:[3],செவ்வாய்:[0,7],புதன்:[2,5],குரு:[8,11],சுக்கிரன்:[1,6],சனி:[9,10]};
const EXALT={சூரியன்:0,சந்திரன்:1,செவ்வாய்:9,புதன்:5,குரு:3,சுக்கிரன்:11,சனி:6};
const SIGN_LORDS=['செவ்வாய்','சுக்கிரன்','புதன்','சந்திரன்','சூரியன்','புதன்','சுக்கிரன்','செவ்வாய்','குரு','சனி','சனி','குரு'];
const norm=n=>{n=Number(n)%12;return n<0?n+12:n;};
const rasi=longitude=>Math.floor((((Number(longitude)%360)+360)%360)/30);
const planetMap=chart=>Object.fromEntries((Array.isArray(chart?.planets)?chart.planets:[]).map(p=>[p.name,p]));

export function phase1LordForSign(sign,chart){
  const s=norm(Number(sign));
  if(s===7){
    const candidates=['செவ்வாய்','கேது'];
    return candidates.sort((a,b)=>{
      const pa=planetMap(chart)[a],pb=planetMap(chart)[b];
      const score=p=>p?((OWN[p.name]||[]).includes(s)?2:0)+(EXALT[p.name]===s?5:0)+((chart.planets||[]).filter(x=>rasi(x.longitude)===rasi(p.longitude)).length):0;
      return score(pb)-score(pa);
    })[0]||'செவ்வாய்';
  }
  if(s===10){
    const candidates=['சனி','ராகு'];
    return candidates.sort((a,b)=>{
      const pa=planetMap(chart)[a],pb=planetMap(chart)[b];
      const score=p=>p?((OWN[p.name]||[]).includes(s)?2:0)+(EXALT[p.name]===s?5:0)+((chart.planets||[]).filter(x=>rasi(x.longitude)===rasi(p.longitude)).length):0;
      return score(pb)-score(pa);
    })[0]||'சனி';
  }
  return SIGN_LORDS[s];
}

export function specialArudhaSign(sourceSign,chart){
  const s=norm(Number(sourceSign));
  const lord=phase1LordForSign(s,chart);
  const lordPlanet=planetMap(chart)[lord];
  if(!lordPlanet||!Number.isFinite(Number(lordPlanet.longitude)))return null;
  const lordSign=rasi(lordPlanet.longitude);
  let result=norm(lordSign+norm(lordSign-s));
  if(result===s)result=norm(s+9);
  else if(result===norm(s+6))result=norm(s+3);
  return {sign:result,lord,lordSign};
}

export function calculateArudhaPadas(chart){
  const lagnaSign=rasi(Number(chart?.lagna?.longitude||0));
  return Array.from({length:12},(_,index)=>{
    const house=index+1;
    const sourceSign=norm(lagnaSign+index);
    const pada=specialArudhaSign(sourceSign,chart);
    return {house,code:house===1?'AL':house===12?'UL':'A'+house,sourceSign,
      lord:pada?.lord||null,lordSign:pada?.lordSign??null,signIndex:pada?.sign??null};
  });
}
