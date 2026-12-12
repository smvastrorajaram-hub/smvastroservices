import Swisseph from './wasm/swisseph.mjs';
const SWIEPH=2, SPEED=256, SIDEREAL=65536, LAHIRI=1, GREG=1;
const SWISS_EPHEMERIS_GROUPS=Object.freeze([
  // Adjacent groups provide the UTC-day margin needed by local civil dates
  // at the 600 and 2999 boundaries (e.g. pre-sunrise / western time zones).
  {first:1,last:599,suffix:'00'},
  {first:600,last:1199,suffix:'06'},
  {first:1200,last:1799,suffix:'12'},
  {first:1800,last:2399,suffix:'18'},
  {first:2400,last:2999,suffix:'24'},
  {first:3000,last:3599,suffix:'30'}
]);
export function swissEphemerisFilesForDate(date){
  const value=String(date||'');
  const match=value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!match)throw new RangeError('Swiss Ephemeris requires an ISO YYYY-MM-DD date.');
  const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
  const check=new Date(0);check.setUTCFullYear(year,month-1,day);
  if(year<600||year>3000||check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)
    throw new RangeError('Swiss Ephemeris internal date range is 600–3000.');
  const group=SWISS_EPHEMERIS_GROUPS.find(item=>year>=item.first&&year<=item.last);
  if(!group)throw new RangeError('No Swiss Ephemeris file group covers this date.');
  const files=['sepl_'+group.suffix+'.se1','semo_'+group.suffix+'.se1'];
  if(year===600&&month===1&&day===1)files.push('sepl_00.se1','semo_00.se1');
  if(year===2999&&month===12&&day===31)files.push('sepl_30.se1','semo_30.se1');
  return files;
}
export async function createSMVSwissEph(options={}){
  const moduleOptions={locateFile:(path)=>{if(options.wasmBinary)return path;const u=new URL('./wasm/'+path, import.meta.url);return (typeof process!=='undefined'&&process.versions?.node)?decodeURIComponent(u.pathname):u.href;}};
  if(options.wasmBinary)moduleOptions.wasmBinary=options.wasmBinary;
  const M=await Swisseph(moduleOptions);
  const EPHE_FILES=Object.freeze(SWISS_EPHEMERIS_GROUPS.flatMap(group=>[
    'sepl_'+group.suffix+'.se1','semo_'+group.suffix+'.se1'
  ]));
  const loadedEphemerisFiles=new Set();
  const fileLoads=new Map();
  let swephEntry;
  try{swephEntry=M.FS?.analyzePath?.('/sweph');}
  catch(error){throw fsDiagnostic('inspect-directory','/sweph','',error);}
  if(swephEntry?.exists){
    const node=swephEntry.object;
    const isDirectory=!!(node&&M.FS?.isDir?.(node.mode));
    if(!isDirectory){
      const error=new Error('/sweph exists but is not a directory (it may be a file).');
      error.name='SwissEphemerisPathTypeError';
      error.errno=20;
      error.code='ENOTDIR';
      error.path='/sweph';
      error.operation='validate-directory';
      throw error;
    }
  }else{
    try{M.FS_createPath('/','sweph',true,true);}
    catch(error){throw fsDiagnostic('create-directory','/sweph','',error);}
  }
  const nodeFs=typeof process!=='undefined'&&process.versions?.node
    ?await import('node:fs/promises'):null;
  const fsDiagnostic=(operation,path,filename,cause)=>{
    const error=new Error('Swiss Ephemeris filesystem failure during '+operation+' at '+path+
      (filename?' (file '+filename+')':'')+': '+String(cause?.message||cause||'unknown error'));
    error.name=String(cause?.name||'SwissEphemerisFilesystemError');
    error.errno=Number.isFinite(Number(cause?.errno))?Number(cause.errno):null;
    error.code=String(cause?.code||'');
    error.operation=operation;
    error.path=path;
    error.filename=filename||'';
    error.loadedEphemerisFiles=Array.from(loadedEphemerisFiles);
    error.cause=cause;
    return error;
  };
  async function loadEphemerisFile(filename){
    if(loadedEphemerisFiles.has(filename))return;
    if(fileLoads.has(filename))return fileLoads.get(filename);
    const task=(async()=>{
      const url=typeof options.readEphemerisFile==='function'
        ?{href:'native:///'+filename}
        :new URL('../ephe/'+filename,import.meta.url);
      let bytes;
      try{
        if(typeof options.readEphemerisFile==='function'){
          const supplied=await options.readEphemerisFile(filename);
          if(!supplied)throw new Error('Native runtime did not provide required local ephemeris file '+filename);
          bytes=supplied instanceof Uint8Array?supplied:new Uint8Array(supplied);
        }else if(nodeFs)bytes=new Uint8Array(await nodeFs.readFile(url));
        else{
          const response=await fetch(url,{cache:'force-cache'});
          if(!response.ok){
            const error=new Error('HTTP '+response.status+' '+response.statusText);
            error.status=response.status;
            throw error;
          }
          bytes=new Uint8Array(await response.arrayBuffer());
        }
      }catch(error){throw fsDiagnostic('read-ephemeris-source',url.href,filename,error);}
      const header=typeof TextDecoder==='function'
        ?new TextDecoder().decode(bytes.subarray(0,80))
        :Array.from(bytes.subarray(0,80),value=>String.fromCharCode(value)).join('');
      if(bytes.length<1024||!header.startsWith('SWISSEPH')||!header.includes(filename)){
        const error=new Error('Swiss Ephemeris data file has an invalid .se1 header or size.');
        error.name='SwissEphemerisDataValidationError';
        error.byteLength=bytes.length;
        error.header=header.trim();
        throw fsDiagnostic('validate-ephemeris-data',url.href,filename,error);
      }
      const targetPath='/sweph/'+filename;
      try{
        const existing=M.FS.analyzePath(targetPath);
        if(existing?.exists){
          if(!existing.object||!M.FS.isFile(existing.object.mode)){
            const error=new Error('Existing ephemeris target is not a regular file; refusing to replace it.');
            error.name='SwissEphemerisExistingPathTypeError';
            error.path=targetPath;
            throw error;
          }
          const existingBytes=M.FS.readFile(targetPath);
          let identical=existingBytes.length===bytes.length;
          if(identical){
            for(let i=0;i<bytes.length;i++){if(existingBytes[i]!==bytes[i]){identical=false;break;}}
          }
          if(!identical){
            const error=new Error('Existing WASM ephemeris file differs from the verified source .se1 file; refusing to overwrite it.');
            error.name='SwissEphemerisExistingFileMismatchError';
            error.existingByteLength=existingBytes.length;
            error.sourceByteLength=bytes.length;
            throw error;
          }
          loadedEphemerisFiles.add(filename);
          return;
        }
        M.FS_createDataFile('/sweph',filename,bytes,true,true,true);
        const written=M.FS.analyzePath(targetPath);
        if(!written?.exists||!written.object||!M.FS.isFile(written.object.mode)){
          const error=new Error('Ephemeris data file was not created as a regular file.');
          error.name='SwissEphemerisWriteVerificationError';
          throw error;
        }
        const writtenBytes=M.FS.readFile(targetPath);
        let writeMatches=writtenBytes.length===bytes.length;
        if(writeMatches){
          for(let i=0;i<bytes.length;i++){if(writtenBytes[i]!==bytes[i]){writeMatches=false;break;}}
        }
        if(!writeMatches){
          const error=new Error('Newly written WASM ephemeris file does not match the verified source bytes.');
          error.name='SwissEphemerisWriteVerificationError';
          error.writtenByteLength=writtenBytes.length;
          error.sourceByteLength=bytes.length;
          throw error;
        }
        loadedEphemerisFiles.add(filename);
      }catch(error){throw fsDiagnostic('write-or-verify-ephemeris-file',targetPath,filename,error);}
    })();
    fileLoads.set(filename,task);
    try{await task;}finally{if(fileLoads.get(filename)===task)fileLoads.delete(filename);}
  }
  async function ensureEphemerisFilesForDate(date){
    const names=swissEphemerisFilesForDate(date);
    await Promise.all(names.map(loadEphemerisFile));
    return Object.freeze(Array.from(loadedEphemerisFiles));
  }
  async function ensureAllEphemerisFiles(){
    for(const filename of EPHE_FILES)await loadEphemerisFile(filename);
    return Object.freeze(Array.from(loadedEphemerisFiles));
  }
  if(options?.initialDate)await ensureEphemerisFilesForDate(options.initialDate);
  else await ensureAllEphemerisFiles();
  try{M.ccall('swe_set_ephe_path','void',['string'],['/sweph']);}
  catch(error){throw fsDiagnostic('set-swiss-ephemeris-path','/sweph','',error);}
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
        inclinationDegrees:n(elements[2]),ascendingNodeDegrees:n(elements[3]),
        argumentOfPeriapsisDegrees:n(elements[4]),perihelionLongitude:n(elements[5]),
        meanAnomalyDegrees:n(elements[6]),trueAnomalyDegrees:n(elements[7]),
        eccentricAnomalyDegrees:n(elements[8]),
        frame:'mean-ecliptic-J2000-heliocentric-osculating',
        source:'Swiss Ephemeris WASM swe_get_orbital_elements',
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
    get loadedEphemerisFiles(){return Object.freeze(Array.from(loadedEphemerisFiles));},
    ensureEphemerisFilesForDate,
    ensureAllEphemerisFiles,
    ephemerisPath:'/sweph',
    ayanamsa(jd){return M.ccall('swe_get_ayanamsa_ut','number',['number'],[jd])},
    houses,
    housesTropical,
    close(){M.ccall('swe_close','void',[],[])}
  };
}
export default createSMVSwissEph;
