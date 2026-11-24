import assert from 'node:assert/strict';
import {
  sauraNativeOffsetDegreesFromBurgessIau76,
  transferSauraMeanToEffectiveLahiri
} from '../public/horoscope/offline/effective-lahiri-frame.browser.mjs';

import {sauraFivePlanetCheshtaInputs}
  from '../public/horoscope/offline/saura-classical-mean-motion.browser.mjs';
import {sauraMandoccaResearch}
  from '../public/horoscope/offline/saura-classical-true-longitude.browser.mjs';
import {sauraTabularFourPassTrueLongitude}
  from '../public/horoscope/offline/saura-classical-tabular-jya.browser.mjs';
import {bphsFivePlanetCheshtaFromClassicalMeans}
  from '../public/horoscope/offline/bphs-swiss-solar-cheshta.browser.mjs';

const jd = (year, month, day) => {
  let y=year,m=month;
  if(m<=2){y-=1;m+=12;}
  const a=Math.floor(y/100),b=2-a+Math.floor(a/4);
  return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+
    day+b-1524.5;
};
const norm = value => ((value%360)+360)%360;
const close = (actual,expected,tolerance,message) =>
  assert.ok(Math.abs(actual-expected)<=tolerance,
    message+': expected '+expected+', received '+actual);

const burgess1860 = sauraNativeOffsetDegreesFromBurgessIau76(jd(1860,1,1));
const saura2020 = sauraNativeOffsetDegreesFromBurgessIau76(jd(2020,1,1));
close(burgess1860,18+5/60+8.25/3600,1e-10,
  'Burgess Saura zero point must reproduce at its own epoch');
close(saura2020,20.32014772666326,1e-7,
  'Burgess Saura zero point must use IAU76 precession at 2020');

const meanSaura=125.25;
const effectiveLahiri=24.125;
close(
  transferSauraMeanToEffectiveLahiri(meanSaura,saura2020,effectiveLahiri),
  norm(meanSaura+saura2020-effectiveLahiri),
  1e-12,
  'Saura mean must be transferred from its native frame into Effective Lahiri'
);


const birthJd=jd(2020,6,15)+0.5;
const sauraAtBirth=sauraNativeOffsetDegreesFromBurgessIau76(birthJd);
const tamil={Mars:'செவ்வாய்',Mercury:'புதன்',Jupiter:'குரு',Venus:'சுக்கிரன்',Saturn:'சனி'};
const bodies=['Mars','Mercury','Jupiter','Venus','Saturn'];
for(const body of bodies){
  const input=sauraFivePlanetCheshtaInputs(birthJd,body);
  const inner=body==='Mercury'||body==='Venus';
  close(input.meanLongitude,inner?input.meanSunLongitude:input.ownMeanOrbitLongitude,
    1e-12,body+' BPHS selected Mean input');
  close(input.sheeghrocha,inner?input.ownMeanOrbitLongitude:input.meanSunLongitude,
    1e-12,body+' BPHS own Sheeghroccheya input');
  const apsis=sauraMandoccaResearch(birthJd,body);
  const trueModel=sauraTabularFourPassTrueLongitude({
    planet:body,meanLongitude:input.meanLongitude,mandocca:apsis.mandocca,
    sheeghrocha:input.sheeghrocha,mandaKarṇaConvention:'verse39-direct-jya'
  });
  assert.ok(Number.isFinite(trueModel.trueLongitude),body+' historical Surya Siddhanta True Longitude');
  assert.equal(trueModel.method,'Sūrya Siddhānta printed 24-point Jya linear interpolation (3438 trijya)');
  const cheshta=bphsFivePlanetCheshtaFromClassicalMeans(
    tamil[body],input.meanSunLongitude,input.ownMeanOrbitLongitude,trueModel.trueLongitude
  );
  assert.ok(Number.isFinite(cheshta.virupa)&&cheshta.virupa>=0&&cheshta.virupa<=60,
    body+' BPHS Ch27 24-25 Cheshta');
  const effectiveMean=transferSauraMeanToEffectiveLahiri(input.meanLongitude,sauraAtBirth,effectiveLahiri);
  const effectiveTrue=transferSauraMeanToEffectiveLahiri(trueModel.trueLongitude,sauraAtBirth,effectiveLahiri);
  const effectiveApsis=transferSauraMeanToEffectiveLahiri(input.sheeghrocha,sauraAtBirth,effectiveLahiri);
  assert.ok([effectiveMean,effectiveTrue,effectiveApsis].every(Number.isFinite),
    body+' Mean/True/Sheeghroccheya frame transfer');
}

console.log(JSON.stringify({
  pass:true,
  burgessSauraOffset1860Degrees:burgess1860,
  burgessSauraOffset2020Degrees:saura2020,
  transfer:'Saura longitude + Burgess/IAU76 native offset - same-epoch Effective Lahiri offset'
}));
