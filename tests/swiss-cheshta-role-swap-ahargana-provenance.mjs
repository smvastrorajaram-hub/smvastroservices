import assert from 'node:assert/strict';
import { swissMeanCheshtaLongitudes } from '../public/horoscope/offline/swiss-mean-orbit-cheshta.browser.mjs';
import { traditionalAharganaLords } from '../public/horoscope/offline/true-bphs-components.browser.mjs';
import { bphsDrigBalaFromAspects } from '../public/horoscope/offline/bphs-shadbala-rectification.browser.mjs';

// Source-level guards for the Swiss input convention, the documented BPHS
// Ahargana anchor, and the current literal-reading Drig aggregation status.
// This is not a certification of arbitrary-date classical planetary inputs.
const meanByBody=new Map([[14,100],[4,50],[2,210],[5,130],[6,275],[3,320]]);
const swe={orbitalElements(_jd,body){return {meanLongitude:meanByBody.get(body)};}};
const jdTt=2451545,lahiri=0;
for(const [name,body] of [['Mars',4],['Mercury',2],['Jupiter',5],['Venus',6],['Saturn',3]]){
  const row=swissMeanCheshtaLongitudes(swe,body,name,jdTt,lahiri);
  const planetMean=meanByBody.get(body);
  const meanSun=(meanByBody.get(14)+180)%360;
  if(name==='Mercury'||name==='Venus'){
    assert.equal(row.meanSunLongitude,meanSun,name+' Mean Sun source');
    assert.equal(row.meanLongitude,row.meanSunLongitude,name+' Mean role');
    assert.equal(row.sheeghroccheyaLongitude,row.ownHeliocentricMeanLongitude,name+' Sheeghroccheya role');
  }else{
    assert.equal(row.meanLongitude,row.ownHeliocentricMeanLongitude,name+' Mean role');
    assert.equal(row.meanLongitude,planetMean,name+' planet mean source');
    assert.equal(row.sheeghroccheyaLongitude,row.meanSunLongitude,name+' Sheeghroccheya role');
  }
  assert.match(row.meanLongitudeMethod,/orbitalElements\(\)\.meanLongitude/);
  assert.equal(row.epochJdTt,jdTt);
  assert.match(row.meanLongitudeModel,/not a classical BPHS\/Siddhanta mean-motion table/);
}

const anchor=traditionalAharganaLords('1983-12-31');
assert.equal(anchor.ahargana,65142,'Santhanam base Ahargana through 1983-12-31');
assert.equal(anchor.dinaLord,'சனி','Dina lord follows the sunrise-day civil date');
assert.equal(anchor.abdaMasaEpochVerified,true,'documented BPHS Ch.27 Ahargana anchor');
assert.equal(anchor.aharganaEpochAnchor,65142);
const natal=traditionalAharganaLords('1992-07-31');
assert.equal(natal.ahargana,68277,'31-07-1992 Ahargana = 65142 + 3135 elapsed days');
assert.equal(natal.abdaLord,'சூரியன்','31-07-1992 Varshadhipati');
assert.equal(natal.masaLord,'சூரியன்','31-07-1992 Masadhipati');
assert.equal(natal.dinaLord,'சுக்கிரன்','31-07-1992 Dinadhipati');

const drik=bphsDrigBalaFromAspects([
  {name:'குரு',virupa:20,benefic:true},
  {name:'செவ்வாய்',virupa:12,benefic:false}
]);
assert.equal(drik.virupa,20+(20-12)/4);
assert.equal(drik.interpretationStatus,'PRIMARY_TEXT_LITERAL_READING_REVIEWED');
console.log('Swiss Cheshta role-swap / Ahargana provenance / Drig interpretation guards passed.');
