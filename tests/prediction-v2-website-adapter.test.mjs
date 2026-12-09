import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPredictionV2FromWebsiteFullResult } from '../public/horoscope/prediction-v2/index.mjs';

const tamilPlanets=['சூரியன்','சந்திரன்','செவ்வாய்','புதன்','குரு','சுக்கிரன்','சனி','ராகு','கேது'];
const signs=['மேஷம்','ரிஷபம்','மிதுனம்','கடகம்','சிம்மம்','கன்னி','துலாம்','விருச்சிகம்','தனுசு','மகரம்','கும்பம்','மீனம்'];

function makeWebsiteFullResult(){
  const planets=tamilPlanets.map((name,index)=>({
    name,
    longitude:index*37+5,
    rasi:signs[Math.floor((index*37+5)/30)%12],
    degree:'05°00′00″',
    bhava:index%12+1,
    retrograde:index===6,
    strength:{ownSign:index===4,exalted:false,debilitated:false,combustion:index===3,relationship:'நட்பு'},
    strength6:{
      available:true,
      classicalCertified:false,
      totalVirupa:400+index,
      totalRupa:(400+index)/60,
      requiredVirupa:360,
      components:{sthana:{total:100+index},dig:40,kala:{total:80},cheshta:60,naisargika:50,drik:30}
    }
  }));
  const bhavas=Array.from({length:12},(_,index)=>({
    house:index+1,
    rasiIndex:index,
    rasi:signs[index],
    madhyaLongitude:index*30+15,
    longitude:index*30+10
  }));
  const bav=tamilPlanets.slice(0,7).map((planet,index)=>({
    planet,
    bindus:Array.from({length:12},(_,sign)=>index+sign+1),
    total:48+index
  }));
  return {
    ok:true,
    meta:{complete:true,version:'SMV-full-1'},
    chart:{
      birth:{date:'1994-06-15',time:'13:03',latitude:11.23,longitude:78.88,timezone:'Asia/Kolkata',utcOffsetMinutes:330,place:'Perambalur'},
      birthDate:'1994-06-15',birthTime:'13:03',birthPlace:'Perambalur',
      lagna:{longitude:10,rasi:'மேஷம்'},
      planets,
      bhavas,
      bhavaBala:{
        available:true,method:'BPHS_CH27_V26_31_SRIPATI_BHAVA_MADHYA',unit:'virupa',
        rows:Array.from({length:12},(_,index)=>({house:index+1,available:true,totalVirupa:200+index,totalRupa:(200+index)/60}))
      },
      shadbalaMethod:'SMV website BPHS Shadbala',
      classicalCertified:false,
      dashas:{periods:[{
        lord:'சனி',level:'MD',start:'2023-01-01',end:'2042-01-01',
        antardashas:[{lord:'குரு',start:'2026-01-01',end:'2028-01-01',
          pratyantardashas:[{lord:'புதன்',start:'2026-12-01',end:'2027-02-01'}]}]
      }]},
      tajakaAnnual:{
        tajakaReturn:{targetYear:2026,returnDate:'2026-06-15',returnTime:'18:20'},
        lagna:{longitude:20},planets
      }
    },
    advanced:{
      ashtakavarga:{
        bhinna:bav,sarva:Array.from({length:12},(_,index)=>25+index),
        sarvaTotal:337,planetTotals:Object.fromEntries(bav.map(x=>[x.planet,x.total])),
        kakshya:{lords:['சனி','குரு','செவ்வாய்','சூரியன்','சுக்கிரன்','புதன்','சந்திரன்','லக்னம்'],items:[]},
        method:'SMV ASTRO existing website BAV/SAV'
      },
      vargas:[{division:'D-9',name:'Navamsa',planets:planets.map((p,index)=>({
        planet:p.name,longitude:(p.longitude*9)%360,rasi:signs[Math.floor(((p.longitude*9)%360)/30)],
        natalLongitude:p.longitude,nakshatra:'அஸ்வினி',pada:1
      }))}],
      avastha:[{planet:'சனி',balaAvastha:'யுவ'}],
      avastha154:{alertness:[{planet:'சனி',alertState:'Jaagrita',moodState:'Deepta'}],activity:[]},
      phase2:{
        charaKarakas:tamilPlanets.slice(0,7).map((planet,index)=>({planet,karaka:['ஆத்மகாரக','அமாத்யகாரக','ப்ராத்ருகாரக','மாத்ருகாரக','புத்ரகாரக','ஞாதிகாரக','தாரகாரக'][index]})),
        karakamsha:'தனுசு',
        yogas:{items:[],summary:{count:0}}
      },
      v5:{
        phase1:{
          grahaDrishti:{items:[{planet:'குரு',aspects:[{house:5,rasi:'சிம்மம்'}]}]},
          rasiDrishti:{items:[{planet:'குரு',from:'சிம்மம்',aspects:['துலாம்']}]},
          argala:{items:[{targetSign:'மேஷம்',argala:[],virodhargala:[]}]},
          arudhas:{items:[{house:1,name:'AL',rasi:'மிதுனம்'}]}
        },
        jaimini:{charaKarakas:[{planet:'குரு',karaka:'ஆத்மகாரக'}],karakamsha:'தனுசு'},
        sodhyaPinda:{planetPindas:[{planet:'Jupiter',sodyaPinda:123}]},
        sahams:{items:[{name:'Vivaha Saham',longitude:120}]},
        kalaChakraDasa:{available:true,sequence:[]}
      },
      tajaka:{
        returnInfo:{returnDate:'2026-06-15',returnTime:'18:20'},
        muntha:{rasi:'சிம்மம்',house:5},
        yearLord:'குரு',
        panchaVargiyaBala:{குரு:{total:17.5,components:{uccha:4,saptavargaja:5,ojayugma:2,kendradi:3,drekkana:3.5}},
        },
        aspects:[{a:'குரு',b:'சுக்கிரன்',ithasala:true}],
        yogas:[{name:'Ithasala Yoga',reason:'test',meaning:'test'}],
        harshaBala:[{planet:'குரு',units:15}],
        annualDasas:{patyayini:[]}
      },
      planetRelations:{rows:[]}
    },
    phase4:{
      narayana:{available:true,sequence:[]},
      lagnaKendradi:{available:true,sequence:[]},
      sudasa:{available:true,sequence:[]},
      drigdasa:{available:true,sequence:[]},
      charaDasa:{available:true,sequence:[{rasi:'மேஷம்',start:'2026-01-01',end:'2027-01-01'}]},
      niryaanaShoola:{available:true,sequence:[]},
      shoola:{available:true,sequence:[]},
      kalachakra:{available:true,sequence:[]}
    },
    transit:{date:'2026-12-08',planets:[]},
    birthPanchang:{},
    dailyPanchang:{date:'2026-12-08'}
  };
}

test('V2 website adapter reuses completed SMV ASTRO chart, advanced, and Phase-4 outputs',()=>{
  const full=makeWebsiteFullResult();
  const lifeReport={engine:'SMV website integrated judgement',topics:[{number:8,paragraphs:['Existing risk and cancellation evidence']}],v311:{judgements:[{house:8,maraka:true,badhaka:true,neechaBhanga:{confirmed:true}}]}};
  const lifeTimeline={
    engine:'SMV website 15-year timeline',
    dasha:[{md:'சனி',ad:'குரு',from:'2026-01-01',to:'2027-01-01'}],
    transitTimeline:{
      referenceDate:'2026-12-08',end:'2027-12-08',
      initialPositions:{Jupiter:{sign:9},Saturn:{sign:6},Rahu:{sign:0},Ketu:{sign:6}},
      events:[
        {date:'2027-01-01',planet:'Jupiter',from:9,to:10},
        {date:'2027-02-01',planet:'Saturn',from:6,to:7},
        {date:'2027-03-01',planet:'Rahu',from:0,to:11},
        {date:'2027-04-01',planet:'Ketu',from:6,to:5}
      ]
    }
  };
  const specialistResults={maraka:{available:true},badhaka:{available:true},charaDasa:{sequence:[{rasi:'மேஷம்'}]},neechaBhanga:{confirmed:true},tajikaPanchaVargiyaBala:{planet:'குரு',total:17.5}};
  const before=JSON.stringify(full);
  const result=buildPredictionV2FromWebsiteFullResult(full,{
    referenceDate:'2026-12-08',language:'ta',lifeReport,lifeTimeline,specialistResults
  });

  assert.equal(result.ok,true);
  assert.equal(result.mode,'shadow-only');
  assert.equal(result.productionActivated,false);
  assert.equal(result.sourceMode,'website-calculation-reuse');
  assert.equal(result.policy.websiteCalculationReused,true);
  assert.equal(result.policy.websiteShadbalaRecalculated,false);
  assert.equal(result.policy.websiteBhavaBalaRecalculated,false);
  assert.equal(result.policy.websiteAshtakavargaRecalculated,false);
  assert.equal(result.policy.websiteVargasRecalculated,false);
  assert.equal(result.policy.websiteJaiminiRecalculated,false);
  assert.equal(result.policy.websiteDashaSystemsRecalculated,false);
  assert.equal(result.policy.websiteTajakaRecalculated,false);
  assert.equal(result.policy.websiteTransitTimelineReused,true);
  assert.equal(result.policy.websiteTransitWindowsRecalculated,false);
  assert.equal(result.inputCoverage.transitWindows,8);
  assert.equal(result.websiteSourceCoverage.hasTransitTimeline,true);
  assert.equal(result.websiteSourceCoverage.transitWindowCount,8);
  const jupiterTransit=result.timing.transit.find(item=>item.domain==='career')?.windows.find(item=>item.planet==='Jupiter');
  assert.equal(jupiterTransit?.start,'2026-12-08');
  assert.equal(jupiterTransit?.end,'2026-12-31');
  assert.equal(jupiterTransit?.house,10);

  assert.equal(result.interpretedChart.D1.planets.length,9);
  assert.equal(result.interpretedChart.D1.houses.length,12);
  assert.ok(result.interpretedChart.D1.planets.every(p=>['Sun','Moon','Mars','Mercury','Jupiter','Venus','Saturn','Rahu','Ketu'].includes(p.name)));
  assert.ok(result.websiteEvidence.natal.phase1.grahaDrishti.items.some(row=>row.planet==='குரு'&&row.aspects.some(aspect=>aspect.rasi==='சிம்மம்')));
  assert.ok(result.inputCoverage.vargas.includes('D9'));

  // This unusual BAV value proves the website table was reused rather than
  // silently replaced by V2's independent BAV calculator.
  assert.equal(result.ashtakavarga.bhinna.Sun[0],1);
  assert.equal(result.ashtakavarga.totalBindus,337);
  assert.equal(result.ashtakavarga.kakshya.items.length,0);

  // The website's seven-karaka/Jaimini payload is retained without replacing
  // it with V2's separate eight-karaka draft.
  assert.equal(result.jaiminiAudit.source,'SMV ASTRO existing Advanced calculation');
  assert.equal(result.jaiminiAudit.phase2.charaKarakas.length,7);
  assert.equal(result.jaiminiAudit.v5Jaimini.charaKarakas.length,1);
  assert.equal(result.websiteEvidence.natal.bhavaBala.method,'BPHS_CH27_V26_31_SRIPATI_BHAVA_MADHYA');
  assert.equal(result.websiteEvidence.natal.shadbala.planets.length,9);
  assert.equal(result.websiteEvidence.annual.tajaka.panchaVargiyaBala.குரு.total,17.5);
  assert.equal(result.websiteEvidence.dashaSystems.charaDasa.sequence[0].rasi,'மேஷம்');
  assert.equal(result.websiteEvidence.natal.v5.sodhyaPinda.planetPindas[0].sodyaPinda,123);
  assert.equal(result.websiteEvidence.rawResult,full);
  assert.equal(result.websiteEvidence.advancedResult,full.advanced);
  assert.equal(result.websiteEvidence.lifeReport,lifeReport);
  assert.equal(result.websiteEvidence.lifeTimeline,lifeTimeline);
  assert.equal(result.websiteEvidence.specialistResults,specialistResults);
  assert.equal(result.websiteSourceCoverage.hasLifeReport,true);
  assert.equal(result.websiteSourceCoverage.hasLifeTimeline,true);
  assert.equal(result.websiteSourceCoverage.hasSpecialistResults,true);
  assert.deepEqual(full,JSON.parse(before),"adapter must not mutate the website completed calculation result");
});
