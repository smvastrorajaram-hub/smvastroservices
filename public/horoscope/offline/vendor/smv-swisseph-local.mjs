import Swisseph from './wasm/swisseph.mjs';
const SWIEPH=2, SPEED=256, SIDEREAL=65536, LAHIRI=1, GREG=1;
export async function createSMVSwissEph(){
  const M=await Swisseph({locateFile:(path)=>{const u=new URL('./wasm/'+path, import.meta.url);return (typeof process!=='undefined'&&process.versions?.node)?decodeURIComponent(u.pathname):u.href;}});
  const EPHE_FILES=[
    'sepl_06.se1','semo_06.se1','sepl_12.se1','semo_12.se1',
    'sepl_18.se1','semo_18.se1','sepl_24.se1','semo_24.se1'
  ];
  const loadedEphemerisFiles=[];
  const nodeFs=typeof process!=='undefined'&&process.versions?.node
    ?await import('node:fs/promises'):null;
  if(!M.FS?.analyzePath?.('/sweph')?.exists)M.FS_createPath('/','sweph',true,true);
  for(const filename of EPHE_FILES){
    const url=new URL('../ephe/'+filename,import.meta.url);
    let bytes;
    if(nodeFs)bytes=new Uint8Array(await nodeFs.readFile(url));
    else{
      const response=await fetch(url,{cache:'force-cache'});
      if(!response.ok)throw new Error('Swiss Ephemeris data file '+filename+' could not be loaded (HTTP '+response.status+').');
      bytes=new Uint8Array(await response.arrayBuffer());
    }
    const header=new TextDecoder().decode(bytes.subarray(0,80));
    if(bytes.length<1024||!header.startsWith('SWISSEPH')||!header.includes(filename))
      throw new Error('Swiss Ephemeris data file '+filename+' has an invalid .se1 header.');
    M.FS_createDataFile('/sweph',filename,bytes,true,true,true);
    loadedEphemerisFiles.push(filename);
  }
  M.ccall('swe_set_ephe_path','void',['string'],['/sweph']);
  const malloc=M._malloc, free=M._free;
  const utcToJd=(y,mo,d,h,mi,s)=>{const p=malloc(16);M.ccall('swe_utc_to_jd','void',['number','number','number','number','number','number','number','pointer'],[y,mo,d,h,mi,s,GREG,p]);const et=M.HEAPF64[p>>3],ut=M.HEAPF64[(p>>3)+1];free(p);return{et,ut}};
  const calc=(jd,body,flags=0)=>{const p=malloc(48),e=malloc(256);const safeFlags=((Number(flags)||0)&~4)|SWIEPH;let ret,msg,a;try{ret=M.ccall('swe_calc','number',['number','number','number','pointer','pointer'],[jd,body,safeFlags,p,e]);a=Array.from(M.HEAPF64.slice(p>>3,(p>>3)+6));msg=M.UTF8ToString(e);}finally{free(p);free(e);}if(ret<0)throw new Error(msg||'Swiss Ephemeris calculation failed');if(body!==10&&(ret&SWIEPH)!==SWIEPH)throw new Error('Swiss .se1 planetary data not used; alternate ephemeris fallback is forbidden. retFlag='+ret);return{longitude:a[0],latitude:a[1],distance:a[2],speed:a[3],latitudeSpeed:a[4],distanceSpeed:a[5],retFlag:ret,ephemeris:'SWIEPH'};};
  /**
   * Swiss Ephemeris 2.10.03 swe_get_orbital_elements(), return elements[9].
   * These are MODERN HELIOCENTRIC OSCULATING elements (Earth body 14,
   * Mercury 2, Venus 3, Mars 4, Jupiter 5, Saturn 6).
   * They are NOT the BPHS/Siddhantic geocentric mean longitude or
   * planetary Sheeghrocha. Research-only: no natal Shadbala substitution.
   *
   * The C routine requires 50 doubles of output (not the 6-double
   * buffer used for swe_calc). Always release both C allocations.
   */
  const orbitalElements=(jdEt,body,flags=SWIEPH)=>{
    if(!Number.isFinite(jdEt)||![2,3,4,5,6,14].includes(body)||flags!==SWIEPH)
      throw new RangeError('Swiss heliocentric orbital elements: valid ET, Earth or five planets, SWIEPH flags required');
    const valuesPtr=malloc(50*8),errPtr=malloc(256);
    if(!valuesPtr||!errPtr){
      if(valuesPtr)free(valuesPtr);
      if(errPtr)free(errPtr);
      throw new Error('Swiss orbit element memory allocation failed');
    }
    try{
      const rc=M.ccall('swe_get_orbital_elements','number',
        ['number','number','number','pointer','pointer'],
        [jdEt,body,flags,valuesPtr,errPtr]);
      const err=M.UTF8ToString(errPtr);
      if(rc<0)throw new Error(err||'Swiss orbital element calculation failed');
      const elements=Array.from(M.HEAPF64.slice(valuesPtr>>3,(valuesPtr>>3)+17));
      if(![elements[0],elements[1],elements[6],elements[9]].every(Number.isFinite))
        throw new Error('Swiss returned non-finite orbital elements');
      const n=x=>((x%360)+360)%360;
      return {body,meanLongitude:n(elements[9]),meanAnomaly:n(elements[6]),
        semiMajorAxisAU:elements[0],eccentricity:elements[1],
        ascendingNode:n(elements[3]),perihelionLongitude:n(elements[5]),
        frame:'modern-heliocentric-osculating',source:'Swiss Ephemeris WASM swe_get_orbital_elements',
        BPHSClassicalCertified:false,canReplaceClassicalMeanLongitude:false};
    }finally{
      free(valuesPtr);free(errPtr);
    }
  };
  const housesWithFlags=(jd,lat,lon,hs,flags)=>{const cp=malloc(13*8),ap=malloc(10*8);try{const rc=M.ccall('swe_houses_ex','number',['number','number','number','number','number','pointer','pointer'],[jd,flags,lat,lon,hs.charCodeAt(0),cp,ap]);if(rc<0)throw new Error('Swiss Ephemeris houses calculation failed: '+rc);const c=Array.from(M.HEAPF64.slice(cp>>3,(cp>>3)+13)),a=Array.from(M.HEAPF64.slice(ap>>3,(ap>>3)+10));return{cusps:c.slice(1,13),ascendant:a[0],mc:a[1],armc:a[2],vertex:a[3],ascmc:a};}finally{free(cp);free(ap);}};
  const houses=(jd,lat,lon,hs='S')=>housesWithFlags(jd,lat,lon,hs,SIDEREAL);
  const housesTropical=(jd,lat,lon,hs='S')=>housesWithFlags(jd,lat,lon,hs,0);
  return {
    ephemerisMode:'SWISS', version:'Swiss Ephemeris WASM 2.10.03',
    utcToJd,
    setSiderealLahiri(){M.ccall('swe_set_sid_mode','void',['number','number','number'],[LAHIRI,0,0])},
    siderealSpeedFlags(){return SWIEPH|SPEED|SIDEREAL},
    calc,
    orbitalElements,
    loadedEphemerisFiles:Object.freeze(loadedEphemerisFiles.slice()),
    ephemerisPath:'/sweph',
    ayanamsa(jd){return M.ccall('swe_get_ayanamsa_ut','number',['number'],[jd])},
    houses,
    housesTropical,
    close(){M.ccall('swe_close','void',[],[])}
  };
}
export default createSMVSwissEph;
