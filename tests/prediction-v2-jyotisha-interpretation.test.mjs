import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyFunctionalLordship,
  classifyPlanetaryDignity,
  classifyPlanetaryInfluence,
  buildGrahaDrishti,
  applyJyotishaInterpretation,
  JYOTISHA_INTERPRETATION_VERSION,
  JYOTISHA_RULE_REGISTRY,
  EVENT_INTERPRETATION_REGISTRY,
  COMBUSTION_ORBS_DEGREES
} from '../public/horoscope/prediction-v2/jyotisha-interpretation.mjs';
import { DOMAIN_DEFINITIONS } from '../public/horoscope/prediction-v2/domains.mjs';

const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const LORDS = ['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
const PLANETS = ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'];

function makeHouses() {
  return SIGNS.map((sign,index)=>({
    number:index+1,
    sign,
    lord:LORDS[index],
    lordHouse:null,
    occupants:[],
    polarity:'neutral'
  }));
}

function makePlanet(name,sign,degree=10) {
  return {
    name,
    sign,
    longitude:SIGNS.indexOf(sign)*30+degree,
    house:SIGNS.indexOf(sign)+1,
    retrograde:false,
    polarity:'neutral'
  };
}

test('V2 functional lordship distinguishes trinal, Trishadaya and mixed ownership',()=>{
  const virgo=classifyFunctionalLordship(5);
  assert.deepEqual(virgo.Mercury,{nature:'support',ownedHouses:[1,10]});
  assert.deepEqual(virgo.Venus,{nature:'support',ownedHouses:[2,9]});
  assert.deepEqual(virgo.Mars,{nature:'pressure',ownedHouses:[3,8]});
  assert.deepEqual(virgo.Saturn,{nature:'mixed',ownedHouses:[5,6]});
  assert.deepEqual(virgo.Moon,{nature:'pressure',ownedHouses:[11]});
  assert.deepEqual(virgo.Sun,{nature:'neutral',ownedHouses:[12]});
  assert.throws(()=>classifyFunctionalLordship(12),RangeError);
});

test('V2 sign dignity distinguishes exaltation, debilitation, own, friend and enemy signs',()=>{
  assert.equal(classifyPlanetaryDignity('Sun','Aries'),'exalted');
  assert.equal(classifyPlanetaryDignity('Sun','Libra'),'debilitated');
  assert.equal(classifyPlanetaryDignity('Mercury','Gemini'),'own');
  assert.equal(classifyPlanetaryDignity('Jupiter','Libra'),'enemy');
  assert.equal(classifyPlanetaryDignity('Saturn','Aquarius'),'own');
  assert.equal(classifyPlanetaryDignity('Rahu','Taurus'),'unclassified');
});

test('BPHS sign-based graha drishti assigns progressive fractional aspects and special full aspects',()=>{
  const chart={
    lagna:{sign:'Aries',signIndex:0},
    houses:makeHouses(),
    planets:[
      makePlanet('Sun','Aries'),makePlanet('Moon','Taurus'),
      makePlanet('Mercury','Gemini'),makePlanet('Venus','Cancer'),
      makePlanet('Mars','Leo'),makePlanet('Jupiter','Virgo'),
      makePlanet('Saturn','Libra'),makePlanet('Rahu','Scorpio'),
      makePlanet('Ketu','Taurus',20)
    ],
    aspects:[]
  };
  const aspects=buildGrahaDrishti(chart);
  assert.equal(aspects.length,49);
  for(const name of ['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn']){
    assert.equal(aspects.filter(item=>item.from===name).length,7,name+' has seven sign-based aspect positions');
  }
  const mars=aspects.filter(item=>item.from==='Mars');
  assert.deepEqual(mars.map(item=>item.targetHouse).sort((a,b)=>a-b),[1,2,7,8,9,11,12]);
  assert.ok(mars.every(item=>item.sourceRuleId==='BPHS-26-GRAHA-DRISHTI'));
  assert.equal(mars.find(item=>item.type.endsWith('fourth-three-quarter-special-full')).fraction,1);
  assert.equal(mars.find(item=>item.type.endsWith('eighth-three-quarter-special-full')).fraction,1);
  const jupiter=aspects.filter(item=>item.from==='Jupiter');
  assert.deepEqual(jupiter.map(item=>item.targetHouse).sort((a,b)=>a-b),[1,2,3,8,9,10,12]);
  assert.equal(jupiter.find(item=>item.type.endsWith('fifth-half-special-full')).fraction,1);
  assert.equal(jupiter.find(item=>item.type.endsWith('ninth-half-special-full')).fraction,1);
  const saturn=aspects.filter(item=>item.from==='Saturn');
  assert.deepEqual(saturn.map(item=>item.targetHouse).sort((a,b)=>a-b),[1,2,3,4,9,10,11]);
  assert.equal(saturn.find(item=>item.type.endsWith('third-quarter-special-full')).fraction,1);
  assert.equal(saturn.find(item=>item.type.endsWith('tenth-quarter-special-full')).fraction,1);
  const ordinarySunThird=aspects.find(item=>item.from==='Sun'&&item.type.endsWith('third-quarter'));
  const ordinarySunFourth=aspects.find(item=>item.from==='Sun'&&item.type.endsWith('fourth-three-quarter'));
  const ordinarySunFifth=aspects.find(item=>item.from==='Sun'&&item.type.endsWith('fifth-half'));
  assert.equal(ordinarySunThird.fraction,0.25);
  assert.equal(ordinarySunFourth.fraction,0.75);
  assert.equal(ordinarySunFifth.fraction,0.5);
  assert.ok(aspects.every(item=>!['Rahu','Ketu'].includes(item.from)));
});

test('D1 Moon paksha is inherited by Vargas rather than re-derived from transformed longitudes',()=>{
  const chartForMoon = moonLongitude => {
    const planets=PLANETS.map(name=>makePlanet(name,'Aries'));
    const sun=planets.find(item=>item.name==='Sun');
    const moon=planets.find(item=>item.name==='Moon');
    sun.longitude=10;
    sun.sign='Aries';
    moon.longitude=moonLongitude;
    moon.sign=SIGNS[Math.floor(moonLongitude/30)];
    const chart={
      lagna:{sign:'Aries',signIndex:0,longitude:0},
      planets,
      houses:makeHouses(),
      aspects:[]
    };
    return chart;
  };
  const d1=chartForMoon(100); // D1 elongation 90°: waxing classification.
  const d9=chartForMoon(220); // Transformed elongation 210° would classify oppositely.
  const result=applyJyotishaInterpretation({chart:d1,vargas:{D9:d9},dashas:[],transits:[]});
  assert.equal(result.applied,true);
  assert.equal(d1.planets.find(item=>item.name==='Moon').naturalNature,'support');
  assert.equal(d9.planets.find(item=>item.name==='Moon').naturalNature,'support');
});

test('Kendra-only lords are not assigned natural benefic or malefic polarity by default',()=>{
  const virgo=classifyFunctionalLordship(5);
  const chart={planets:[makePlanet('Jupiter','Cancer')]};
  assert.deepEqual(virgo.Jupiter,{nature:'neutral',ownedHouses:[4,7]});
  assert.equal(classifyPlanetaryInfluence(chart,'Jupiter',virgo),'neutral');
});

test('a debilitated lord without sufficient corroboration is not converted into a negative house result',()=>{
  const planets=[
    makePlanet('Sun','Aquarius'),makePlanet('Moon','Aquarius',12),
    makePlanet('Mercury','Aquarius'),makePlanet('Venus','Virgo'),
    makePlanet('Mars','Cancer'),makePlanet('Jupiter','Aquarius',18),
    makePlanet('Saturn','Aquarius',22),makePlanet('Rahu','Cancer',20),
    makePlanet('Ketu','Capricorn',20)
  ];
  const chart={
    lagna:{sign:'Aries',signIndex:0,longitude:0},
    planets,
    houses:makeHouses(),
    aspects:[]
  };
  const result=applyJyotishaInterpretation({
    chart,
    vargas:{},
    dashas:[],
    transits:[]
  });
  const house2=result.charts[0].houses.find(item=>item.house===2);
  assert.equal(classifyPlanetaryDignity('Venus','Virgo'),'debilitated');
  assert.equal(house2.polarity,'neutral');
  assert.ok(['below-directional-threshold','conflicting-or-unresolved'].includes(house2.disposition));
});

test('all 62 event classes across 41 domains have explicit draft interpretation provenance',()=>{
  assert.equal(DOMAIN_DEFINITIONS.length,41);
  assert.equal(JYOTISHA_RULE_REGISTRY.length,5);
  assert.equal(EVENT_INTERPRETATION_REGISTRY.length,62);
  for(const domain of DOMAIN_DEFINITIONS){
    const mapped=EVENT_INTERPRETATION_REGISTRY.filter(item=>item.domain===domain.id);
    const expected=domain.id==='career'?4:(['govjob','foreign','income','investment','inheritance','legal','rivals','vehicles','love','spouse','harmony','mind','intellect','creativity','research','friends','fame','leadership','stamina','dharma','tech','laterlife'].includes(domain.id)?1:2);
    assert.equal(mapped.length,expected,domain.id);
    assert.ok(mapped.every(item=>item.reviewRequired===true));
    assert.ok(mapped.every(item=>item.status==='draft-needs-qualified-jyotisha-review'));
    assert.ok(mapped.every(item=>item.interpretationRuleIds.length===JYOTISHA_RULE_REGISTRY.length));
  }
  assert.match(JYOTISHA_INTERPRETATION_VERSION,/draft/);
});

test('D1 combustion uses planet-specific BPHS solar-distance orbs and is inherited by Vargas',()=>{
  const d1={
    lagna:{sign:'Aries',signIndex:0,longitude:0},
    houses:makeHouses(),
    aspects:[],
    planets:[
      makePlanet('Sun','Aries',5),
      makePlanet('Moon','Taurus',18),
      makePlanet('Mars','Aries',20),
      makePlanet('Mercury','Aries',18),
      makePlanet('Jupiter','Aries',20),
      makePlanet('Venus','Aries',20),
      makePlanet('Saturn','Aries',22),
      makePlanet('Rahu','Scorpio',5),
      makePlanet('Ketu','Taurus',5)
    ]
  };
  const d9={
    lagna:{sign:'Aries',signIndex:0,longitude:0},
    houses:makeHouses(),
    aspects:[],
    planets:d1.planets.map(planet=>({...planet,longitude:(planet.longitude+150)%360,sign:SIGNS[Math.floor(((planet.longitude+150)%360)/30)]}))
  };
  const result=applyJyotishaInterpretation({chart:d1,vargas:{D9:d9},dashas:[],transits:[]});
  const d1Planets=new Map(d1.planets.map(item=>[item.name,item]));
  const d9Planets=new Map(d9.planets.map(item=>[item.name,item]));
  assert.equal(d1Planets.get('Mars').combust,true);
  assert.equal(d1Planets.get('Mercury').combust,true);
  assert.equal(d1Planets.get('Jupiter').combust,false);
  assert.equal(d1Planets.get('Venus').combust,false);
  assert.equal(d1Planets.get('Saturn').combust,false);
  assert.equal(d9Planets.get('Mercury').combust,true,'Varga inherits natal D1 combustion');
  assert.equal(result.planetaryConditionAudit.d1ConjunctionCount>0,true);
  assert.equal(result.planetaryConditionAudit.combustionByPlanet.Mercury.combust,true);
  assert.equal(COMBUSTION_ORBS_DEGREES.Mercury.direct,14);
  assert.equal(COMBUSTION_ORBS_DEGREES.Mercury.retrograde,12);
  assert.equal(COMBUSTION_ORBS_DEGREES.Venus.direct,10);
  assert.equal(COMBUSTION_ORBS_DEGREES.Venus.retrograde,8);
});

test('same-sign conjunctions are stored as chart facts with exact degree separation',()=>{
  const chart={
    lagna:{sign:'Aries',signIndex:0,longitude:0},
    houses:makeHouses(),
    aspects:[],
    planets:[
      makePlanet('Sun','Aries',5),makePlanet('Mercury','Aries',13),
      makePlanet('Moon','Taurus',12),makePlanet('Venus','Cancer',10),
      makePlanet('Mars','Leo',10),makePlanet('Jupiter','Virgo',10),
      makePlanet('Saturn','Libra',10),makePlanet('Rahu','Scorpio',10),
      makePlanet('Ketu','Sagittarius',10)
    ]
  };
  const result=applyJyotishaInterpretation({chart,vargas:{},dashas:[],transits:[]});
  const sunMercury=chart.conjunctions.find(item=>item.planets.includes('Sun')&&item.planets.includes('Mercury'));
  assert.ok(sunMercury);
  assert.equal(sunMercury.sameRasi,true);
  assert.equal(sunMercury.orbDegrees,8);
  assert.equal(result.planetaryConditionAudit.conjunctionOrbIsDescriptiveOnly,true);
});
