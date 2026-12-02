// Assign labels to tithis that BEGIN during one local sunrise-to-next-sunrise day.
// A tithi continuing through sunrise is not repeated as a new daily label.
const TITHI_SCAN_STEP_MS = 6 * 60 * 60 * 1000;
function validTithi(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 30) throw new RangeError('Tithi sampler must return an integer from 1 to 30.');
  return number;
}
export function selectTithiForSunriseDay(sunriseTithi,starts){
  const sunrise=validTithi(sunriseTithi);
  if(!Array.isArray(starts))throw new TypeError('Tithi starts must be an array.');
  if(!starts.length)return sunrise;
  return validTithi(starts[starts.length-1]);
}
export async function findTithiStartsInInterval(startTimestamp,endTimestamp,sampleTithi,{stepMilliseconds=TITHI_SCAN_STEP_MS}={}) {
  const start=Number(startTimestamp),end=Number(endTimestamp),step=Number(stepMilliseconds);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw new RangeError('A valid sunrise-to-next-sunrise interval is required.');
  if(typeof sampleTithi!=='function')throw new TypeError('A tithi sampling function is required.');
  if(!Number.isFinite(step)||step<=0||step>12*60*60*1000)throw new RangeError('Tithi scan step must be greater than zero and no longer than 12 hours.');
  const labels=[];
  const before=validTithi(await sampleTithi(start-1000));
  let current=validTithi(await sampleTithi(start));
  if(before!==current)labels.push(current);
  let cursor=start;const last=end-1;
  while(cursor<last){
    const probe=Math.min(cursor+step,last);if(probe<=cursor)break;
    const next=validTithi(await sampleTithi(probe));
    if(next!==current){
      const transitions=(next-current+30)%30||30;
      for(let offset=1;offset<=transitions;offset++)labels.push(((current-1+offset)%30)+1);
      current=next;
    }
    cursor=probe;
  }
  return labels;
}
