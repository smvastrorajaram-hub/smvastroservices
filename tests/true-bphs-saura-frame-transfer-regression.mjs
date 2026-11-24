import assert from 'node:assert/strict';
import {
  sauraNativeOffsetDegreesFromBurgessIau76,
  transferSauraMeanToEffectiveLahiri
} from '../public/horoscope/offline/effective-lahiri-frame.browser.mjs';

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

console.log(JSON.stringify({
  pass:true,
  burgessSauraOffset1860Degrees:burgess1860,
  burgessSauraOffset2020Degrees:saura2020,
  transfer:'Saura longitude + Burgess/IAU76 native offset - same-epoch Effective Lahiri offset'
}));
