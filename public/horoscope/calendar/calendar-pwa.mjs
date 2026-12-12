/* V354: Separate Pages-domain Calendar install visibility from legacy hosts. */
function ensureCalendarInstallIcon(){
 const icon=document.querySelector('#smvCalendarInstallArea img[data-src]');
 if(icon&&!icon.hasAttribute('src')){icon.src=icon.dataset.src;icon.removeAttribute('data-src');}
}
function scheduleCalendarOfflinePrefetch(registrationPromise){
 const send=()=>{
  Promise.resolve(registrationPromise).then(reg=>{
   const worker=reg?.active||navigator.serviceWorker?.controller;
   worker?.postMessage({type:'SMV_CALENDAR_PREFETCH_OFFLINE'});
  }).catch(()=>{});
 };
 const afterLoad=()=>{
  if(typeof window.requestIdleCallback==='function')window.requestIdleCallback(send,{timeout:1000});
  else send();
 };
 if(document.readyState==='complete')afterLoad();
 else window.addEventListener('load',afterLoad,{once:true});
}
if(location.hostname==='smvastroservices.pages.dev'){
 const params=new URLSearchParams(location.search);
 const area=document.getElementById('smvCalendarInstallArea');
 const button=document.getElementById('calInstall');
 const status=document.getElementById('calInstallStatus');
 const manifest=document.getElementById('calendarManifest');
 let offer=window.__smvCalendarInstallPrompt||null;
 const ta=()=>document.documentElement.lang==='ta';
 const standalone=()=>['standalone','minimal-ui','fullscreen'].some(mode=>matchMedia(`(display-mode: ${mode})`).matches)||navigator.standalone===true;
 const flag=value=>{try{value?localStorage.setItem('smv-calendar-pwa-installed-v217','1'):localStorage.removeItem('smv-calendar-pwa-installed-v217')}catch(_){}};
 const statusText=(en,tamil)=>{if(status)status.textContent=ta()?tamil:en;};
 // The calendar module rebuilds .cal-app-link when the language changes. Use a
 // CSS state on html so a newly inserted link cannot reappear after install.
 const style=document.createElement('style');
 style.id='smv-v354-pages-calendar-install-style';
 style.textContent='html:not(.smv-v354-calendar-install-offered) #smvCalendarInstallArea,#smvDailyCalendar .cal-download-app-link{display:none!important}';
 document.head.appendChild(style);
 const hide=()=>{
  document.documentElement.classList.remove('smv-v354-calendar-install-offered');
  if(area)area.hidden=true;
  const link=document.querySelector('.cal-app-link');if(link)link.hidden=true;
 };
 const show=()=>{
  if(standalone()){hide();return;}
  document.documentElement.classList.add('smv-v354-calendar-install-offered');
  if(area)area.hidden=false;
  const link=document.querySelector('.cal-app-link');if(link)link.hidden=false;
 };
 function language(lang){
  document.documentElement.lang=lang;
  try{localStorage.setItem('smv-calendar-language',lang)}catch(_){ }
  if(manifest)manifest.href=`manifest-${lang}.webmanifest?v=20261110-pwa-icons-v1`;
  const span=button?.querySelector('span');
  if(span)span.textContent=lang==='ta'?'SMV CALENDAR நிறுவுக':'Install SMV CALENDAR';
  window.dispatchEvent(new CustomEvent('smv-language',{detail:lang}));
 }
 document.getElementById('calTamil')?.addEventListener('click',()=>language('ta'));
 document.getElementById('calEnglish')?.addEventListener('click',()=>language('en'));
 let storedLanguage;try{storedLanguage=localStorage.getItem('smv-calendar-language')}catch(_){ }
 const requested=params.get('lang');
 language(['ta','en'].includes(requested)?requested:(storedLanguage==='ta'?'ta':'en'));
 // No stored flag or display-mode can establish installation of the child app
 // on a shared origin. Only appinstalled or a fresh beforeinstallprompt matters.
 function installable(e){
  if(e){e.preventDefault?.();offer=e;window.__smvCalendarInstallPrompt=e;}
  if(standalone()){hide();return;}
  ensureCalendarInstallIcon();
  flag(false);statusText('','');show();
 }
 hide();
 if(offer)installable(offer);
 addEventListener('beforeinstallprompt',installable);
 addEventListener('smv:calendar-installable',()=>{
  if(window.__smvCalendarInstallPrompt)installable(window.__smvCalendarInstallPrompt);
 });
 addEventListener('appinstalled',()=>{
  offer=null;window.__smvCalendarInstallPrompt=null;
  flag(true);hide();statusText('','');
 });
 if('serviceWorker' in navigator){
  const registrationPromise=navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
   .then(async reg=>{try{await reg.update()}catch{};await navigator.serviceWorker.ready;return reg;})
   .catch(()=>{
    statusText('Offline files could not be saved. Reopen while online.','இணையமில்லா சேமிப்பு முடியவில்லை; இணையத்துடன் மீண்டும் திறக்கவும்.');
    return null;
   });
  scheduleCalendarOfflinePrefetch(registrationPromise);
 }
 async function runInstall(){
  if(standalone()){hide();return;}
  const p=offer||window.__smvCalendarInstallPrompt;
  if(!p){hide();return;}
  // Do not await serviceWorker.ready or a timeout before consuming user gesture.
  offer=null;window.__smvCalendarInstallPrompt=null;hide();
  try{
   await p.prompt();
   const choice=await p.userChoice;
   if(choice?.outcome!=='accepted')flag(false);
   // A Chrome accepted choice is NOT appinstalled; don't record a false positive.
  }catch(_){flag(false);}
 }
 button?.addEventListener('click',runInstall);
 addEventListener('smv-calendar-install-request',runInstall);
}else{
let installPrompt=window.__smvCalendarInstallPrompt||null;
const params=new URLSearchParams(location.search);
const installArea=document.getElementById('smvCalendarInstallArea');
const localProductionLighthouse=['localhost','127.0.0.1'].includes(location.hostname)&&params.get('smv-lh-production')==='1';
const installUiEnabled=location.hostname!=='calendar.smvastroservices.in'&&!localProductionLighthouse;
const installButton=document.getElementById('calInstall');
const installStatus=document.getElementById('calInstallStatus');
const manifest=document.getElementById('calendarManifest');
const installedKey='smv-calendar-pwa-installed-v217';
const staleKeys=['smv-calendar-pwa-installed-v1','smv-calendar-pwa-installed-v215','smv-calendar-pwa-installed-v216'];
const ta=()=>document.documentElement.lang==='ta';
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const setStatus=(en,tamil)=>{if(installStatus)installStatus.textContent=ta()?tamil:en};
const appLink=()=>document.querySelector('.cal-app-link');
const show=()=>{if(!installUiEnabled){hide();return;}if(installArea)installArea.hidden=false;ensureCalendarInstallIcon();appLink()?.removeAttribute('hidden');};
const hide=()=>{if(installArea)installArea.hidden=true;appLink()?.setAttribute('hidden','');};
function setStored(key,value){try{value?localStorage.setItem(key,'1'):localStorage.removeItem(key)}catch{}}
function stored(key){try{return localStorage.getItem(key)==='1'}catch{return false}}
function markInstalled(value){setStored(installedKey,value);}
function language(lang){
 document.documentElement.lang=lang;
 try{localStorage.setItem('smv-calendar-language',lang)}catch{}
 if(manifest)manifest.href=`manifest-${lang}.webmanifest`;
 const span=installButton?.querySelector('span');if(span)span.textContent=lang==='ta'?'SMV CALENDAR நிறுவுக':'Install SMV CALENDAR';
 window.dispatchEvent(new CustomEvent('smv-language',{detail:lang}));
}
for(const k of staleKeys)setStored(k,false);
document.getElementById('calTamil')?.addEventListener('click',()=>language('ta'));
document.getElementById('calEnglish')?.addEventListener('click',()=>language('en'));
let storedLanguage;try{storedLanguage=localStorage.getItem('smv-calendar-language')}catch{}
const requested=params.get('lang');language(['ta','en'].includes(requested)?requested:(storedLanguage==='ta'?'ta':'en'));

function installable(e){
 if(e){e.preventDefault?.();installPrompt=e;window.__smvCalendarInstallPrompt=e;}
 ensureCalendarInstallIcon();markInstalled(false);show();setStatus('','');
}
if(standalone()){
 markInstalled(true);hide();
}else if(stored(installedKey)){
 hide();
}else{
 show();
}
addEventListener('smv:calendar-installable',()=>installable(window.__smvCalendarInstallPrompt));
addEventListener('beforeinstallprompt',installable);
addEventListener('appinstalled',()=>{
 installPrompt=null;window.__smvCalendarInstallPrompt=null;
 markInstalled(true);hide();setStatus('','');
});

function waitForInstallPrompt(timeout=6000){
 const existing=installPrompt||window.__smvCalendarInstallPrompt;
 if(existing)return Promise.resolve(existing);
 return new Promise(resolve=>{
  let done=false;
  const finish=value=>{if(done)return;done=true;clearTimeout(timer);removeEventListener('beforeinstallprompt',onPrompt);resolve(value||null)};
  const onPrompt=e=>{e.preventDefault?.();installPrompt=e;window.__smvCalendarInstallPrompt=e;finish(e)};
  const timer=setTimeout(()=>finish(null),timeout);
  addEventListener('beforeinstallprompt',onPrompt,{once:true});
 });
}

let swReady=Promise.resolve(null);
if('serviceWorker'in navigator){
 let reloading=false,adminNavigationPending=false;
 // A controllerchange-triggered reload must not cancel the user's Admin link navigation.
 document.addEventListener('click',event=>{
  const anchor=event.target?.closest?.('a[href]');
  if(!anchor)return;
  try{
   const targetPath=new URL(anchor.href,location.href).pathname;
   const adminPath=new URL('./admin.html',location.href).pathname;
   if(targetPath===adminPath)adminNavigationPending=true;
  }catch(_){}
 },true);
 const reloadKey='smv-calendar-controller-reload-v221';
 navigator.serviceWorker.addEventListener('controllerchange',()=>{
  const url=navigator.serviceWorker.controller?.scriptURL||'';
  const calendarWorker=url.includes('/horoscope/calendar/sw.js');
  const parentHoroscopeWorker=url.includes('/horoscope/sw.js');
  if(reloading||adminNavigationPending||(!calendarWorker&&!parentHoroscopeWorker))return;
  try{if(sessionStorage.getItem(reloadKey)==='1')return;sessionStorage.setItem(reloadKey,'1')}catch{}
  reloading=true;location.reload();
 });
 // A previously installed /horoscope/sw.js can control Calendar before its
 // nested worker activates. Update that parent scope too; do not block the
 // Calendar UI or its own Service Worker while this background check runs.
 void navigator.serviceWorker.register('../sw.js',{scope:'../',updateViaCache:'none'})
  .then(reg=>reg.update()).catch(()=>{});
 swReady=navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(async reg=>{
  try{await reg.update()}catch{}
  await navigator.serviceWorker.ready;
  return reg;
 }).catch(()=>{
  setStatus('Offline files could not be saved. Reopen while online.','இணையமில்லா சேமிப்பு முடியவில்லை; இணையத்துடன் மீண்டும் திறக்கவும்.');
  return null;
 });
 scheduleCalendarOfflinePrefetch(swReady);
}

async function runInstall(){
 if(standalone()){markInstalled(true);hide();return;}
 markInstalled(false);show();setStatus('Checking Chrome install…','Chrome install சரிபார்க்கப்படுகிறது…');
 await swReady;
 let p=installPrompt||window.__smvCalendarInstallPrompt;
 if(!p)p=await waitForInstallPrompt(6000);
 if(!p){
  show();
  setStatus('Chrome has not provided the native install prompt yet. Reload this Calendar page once, then tap Install SMV CALENDAR again. If Chrome still does not offer it, use Chrome menu → Install app.','Chrome native install prompt இன்னும் கிடைக்கவில்லை. இந்த Calendar page-ஐ ஒருமுறை Reload செய்து மீண்டும் Install SMV CALENDAR அழுத்தவும். அதற்குப் பிறகும் வரவில்லை என்றால் Chrome menu → Install app பயன்படுத்தவும்.');
  return;
 }
 installPrompt=null;window.__smvCalendarInstallPrompt=null;
 try{
  await p.prompt();
  const choice=await p.userChoice;
  if(choice?.outcome==='accepted'){
   // Do not hide or mark installed merely because the prompt was accepted.
   // Only appinstalled/standalone confirms the WebAPK was actually installed.
   show();setStatus('Installing SMV CALENDAR…','SMV CALENDAR நிறுவப்படுகிறது…');
  }else{
   markInstalled(false);show();setStatus('Install cancelled.','நிறுவல் ரத்து செய்யப்பட்டது.');
  }
 }catch{
  markInstalled(false);show();setStatus('Chrome menu → Install app.','Chrome menu → Install app பயன்படுத்தவும்.');
 }
}
installButton?.addEventListener('click',runInstall);
addEventListener('smv-calendar-install-request',runInstall);
setTimeout(()=>{if(window.__smvCalendarInstallPrompt)installable(window.__smvCalendarInstallPrompt);},1200);
}
