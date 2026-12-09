/* SMV ASTRO - Deep prediction engine : HTML renderer (escaped, no external deps). */
(function(root){'use strict';
const NS=root.SMVDeepMarriageV300=root.SMVDeepMarriageV300||{};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSS='<style>.smv-deep h4{margin:14px 0 6px;font-size:1.02em}.smv-deep p{margin:6px 0;line-height:1.7}.smv-deep table{width:100%;border-collapse:collapse;margin:8px 0;font-size:.9em}.smv-deep td,.smv-deep th{border:1px solid rgba(128,128,128,.35);padding:4px 6px;text-align:left;vertical-align:top}.smv-deep details{margin:6px 0;border:1px solid rgba(128,128,128,.3);border-radius:8px;padding:4px 8px}.smv-deep summary{cursor:pointer;font-weight:600}.smv-deep .smv-deep-new{font-size:.75em;background:#e8f5e9;color:#1b5e20;border-radius:6px;padding:1px 6px;margin-left:6px}.smv-deep .smv-deep-note{opacity:.75;font-size:.85em}</style>';
function table(rows,cols){return '<div style="overflow-x:auto"><table><tr>'+cols.map(c=>'<th>'+esc(c[0])+'</th>').join('')+'</tr>'+rows.map(r=>'<tr>'+cols.map(c=>'<td>'+esc(r[c[1]])+'</td>').join('')+'</tr>').join('')+'</table></div>'}
function renderHtml(rep){
  let h=CSS+'<div class="smv-deep">';
  h+='<p class="smv-deep-note">விதி அடிப்படையிலான ஆழ்ந்த கணிப்பு (AI அல்ல): '+esc(rep.lagna)+' லக்னம் · தொழில் வலிமை: '+esc(rep.band)+'</p>';
  for(const s of rep.sections){
    h+='<details'+(s.id==='summary'||s.id==='tenth'?' open':'')+'><summary>'+esc(s.title)+'</summary>';
    for(const p of s.paragraphs)h+='<p>'+esc(p)+'</p>';
    if(s.id==='summary'&&s.rows)h+=table(s.rows,[['ஆதாரம்','factor'],['நிலை','note'],['விளைவு','effect']]);
    if(s.id==='dasha'&&s.rows)h+=table(s.rows,[['தசை','lord'],['தொடக்கம்','from'],['முடிவு','to'],['வயது','age'],['தொழில் வலிமை','level']]);
    for(const it of (s.items||[])){h+='<details><summary>'+esc(it.title)+'</summary>';for(const p of it.paragraphs)h+='<p>'+esc(p)+'</p>';h+='</details>'}
    h+='</details>';
  }
  if(rep.domains&&rep.domains.length){
    h+='<h4>பிற துறைப் பலன்கள் ('+rep.domains.length+')</h4>';
    for(const d of rep.domains){h+='<details><summary>'+esc(d.ta)+(d.isNew?'<span class="smv-deep-new">புதியது</span>':'')+' — '+esc(d.band)+'</summary>';for(const p of d.paragraphs)h+='<p>'+esc(p)+'</p>';h+='</details>'}
  }
  return h+'</div>';
}
NS.renderHtml=renderHtml;
if(typeof module!=='undefined'&&module.exports)module.exports=NS;
})(typeof globalThis!=='undefined'?globalThis:this);
