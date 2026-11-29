// SMV CALENDAR - side worker for the Pancha Pakshi day data and the Sarva Muhurtha day context.
// A separate worker keeps calendar-worker.mjs untouched. Same message protocol: {id,kind,input} -> {id,result|error}.
import {muhurtaDay,pakshiDay,birthPakshi} from './calendar-muhurta-day.mjs';
self.onmessage=async({data})=>{
 const {id,kind,input}=data||{};
 try{
  let result;
  if(kind==='muhurta-day')result=await muhurtaDay(input);
  else if(kind==='pakshi-day')result=await pakshiDay(input);
  else if(kind==='birth-pakshi')result=await birthPakshi(input);
  else throw new Error('Unknown task: '+kind);
  self.postMessage({id,result});
 }catch(error){
  self.postMessage({id,error:String(error&&error.message||error)});
 }
};
