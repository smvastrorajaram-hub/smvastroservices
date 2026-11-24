import Swisseph from './wasm/swisseph.mjs';
const SWIEPH=2, SPEED=256, TRUEPOS=16, SIDEREAL=65536, NODBIT_MEAN=1, LAHIRI=1, GREG=1;
export async function createSMVSwissEph(){
  const M=await Swisseph({locateFile:(path)=>{const u=new URL('./wasm/'+path, import.meta.url);return (typeof process!=='undefined'&&process.versions?.node)?decodeURIComponent(u.pathname):u.href;}});
  const EPHE_FILES=[
    'sepl_06.se1','semo_06.se1','sepl_12.se1','semo_12.se1',
    'sepl_18.se1','semo_18.se1','sepl_24.se1','semo_24.se1'
  ];
  const loadedEphemerisFiles=[];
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
    error.loadedEphemerisFiles=loadedEphemerisFiles.slice();
    error.cause=cause;
    return error;
  };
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
  for(const filename of EPHE_FILES){
    const url=new URL('../ephe/'+filename,import.meta.url);
    let bytes;
    try{
      if(nodeFs)bytes=new Uint8Array(await nodeFs.readFile(url));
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
    const header=new TextDecoder().decode(bytes.subarray(0,80));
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
          for(let i=0;i<bytes.length;i++){
            if(existingBytes[i]!==bytes[i]){identical=false;break;}
          }
        }
        if(!identical){
          const error=new Error('Existing WASM ephemeris file differs from the verified source .se1 file; refusing to overwrite it.');
          error.name='SwissEphemerisExistingFileMismatchError';
          error.existingByteLength=existingBytes.length;
          error.sourceByteLength=bytes.length;
          throw error;
        }
        // Reuse only an existing regular file whose complete bytes match the source.
        loadedEphemerisFiles.push(filename);
        continue;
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
        for(let i=0;i<bytes.length;i++){
          if(writtenBytes[i]!==bytes[i]){writeMatches=false;break;}
        }
      }
      if(!writeMatches){
        const error=new Error('Newly written WASM ephemeris file does not match the verified source bytes.');
        error.name='SwissEphemerisWriteVerificationError';
        error.writtenByteLength=writtenBytes.length;
        error.sourceByteLength=bytes.length;
        throw error;
      }
    }catch(error){throw fsDiagnostic('write-or-verify-ephemeris-file',targetPath,filename,error);}
    loadedEphemerisFiles.push(filename);
  }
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
        ascendingNode:n(elements[3]),perihelionLongitude:n(elements[5]),
        frame:'modern-heliocentric-osculating',source:'Swiss Ephemeris WASM swe_get_orbital_elements',
        BPHSClassicalCertified:false,canReplaceClassicalMeanLongitude:false};
    }finally{
      free(valuesPtr);free(errPtr);
    }
  };
  /**
   * Research-only geocentric true position: Swiss SWIEPH + TRUEPOS + SPEED
   * + sidereal Lahiri. No HELCTR/BARYCTR/TOPCTR flag is set, so swe_calc's
   * default planetary origin is geocentric. Call setSiderealLahiri() first.
   */
  const trueGeocentricPosition=(jdEt,body)=>{
    if(!Number.isFinite(jdEt)||![2,3,4,5,6].includes(body))
      throw new RangeError('Swiss geocentric true position requires ET and one of the five BPHS planets');
    const result=calc(jdEt,body,SWIEPH|SPEED|SIDEREAL|TRUEPOS);
    return {...result,positionDefinition:'geocentric true ecliptic longitude; light-time correction disabled',
      coordinateFrame:'Lahiri sidereal (after setSiderealLahiri)',
      source:'Swiss Ephemeris swe_calc with SWIEPH|SPEED|SIDEREAL|TRUEPOS',
      BPHSInputMappingCertified:false};
  };
  /**
   * Research-only Swiss mean nodes/apsides output. SE_NODBIT_MEAN requests
   * mean rather than osculating nodes/apsides. The raw perihelion vector is
   * exposed without relabelling it as BPHS Seeghroccheya/apogee: its physical
   * role and reference origin must be established independently.
   */
  const meanApsides=(jdEt,body)=>{
    if(!Number.isFinite(jdEt)||![2,3,4,5,6].includes(body))
      throw new RangeError('Swiss mean apsides requires ET and one of the five BPHS planets');
    const ascPtr=malloc(6*8),descPtr=malloc(6*8),periPtr=malloc(6*8),aphePtr=malloc(6*8),errPtr=malloc(256);
    if(!ascPtr||!descPtr||!periPtr||!aphePtr||!errPtr){
      if(ascPtr)free(ascPtr);if(descPtr)free(descPtr);if(periPtr)free(periPtr);
      if(aphePtr)free(aphePtr);if(errPtr)free(errPtr);
      throw new Error('Swiss mean-apsides memory allocation failed');
    }
    try{
      const flags=SWIEPH|SPEED|SIDEREAL;
      const method=NODBIT_MEAN;
      const rc=M.ccall('swe_nod_aps','number',
        ['number','number','number','number','pointer','pointer','pointer','pointer','pointer'],
        [jdEt,body,flags,method,ascPtr,descPtr,periPtr,aphePtr,errPtr]);
      const err=M.UTF8ToString(errPtr);
      if(rc<0)throw new Error(err||'Swiss mean nodes/apsides calculation failed');
      const read=ptr=>Array.from(M.HEAPF64.slice(ptr>>3,(ptr>>3)+6));
      const vector=values=>({longitude:values[0],latitude:values[1],distance:values[2],
        longitudeSpeed:values[3],latitudeSpeed:values[4],distanceSpeed:values[5]});
      const ascendingNode=vector(read(ascPtr)),descendingNode=vector(read(descPtr));
      const perihelion=vector(read(periPtr)),aphelion=vector(read(aphePtr));
      for(const [name,v] of Object.entries({ascendingNode,descendingNode,perihelion,aphelion}))
        if(!Object.values(v).every(Number.isFinite))throw new Error('Swiss mean apsides returned invalid '+name);
      return {body,ascendingNode,descendingingNode:descendingNode,perihelion,aphelion,
        requestedMode:'SE_NODBIT_MEAN',method,flags,
        source:'Swiss Ephemeris swe_nod_aps; SWIEPH|SPEED|SIDEREAL; method=SE_NODBIT_MEAN',
        seeghroccheyaMapping:'UNRESOLVED: Swiss mean perihelion/aphelion are orbital apsides; neither is asserted to be BPHS Seeghroccheya',
        BPHSInputMappingCertified:false};
    }finally{free(ascPtr);free(descPtr);free(periPtr);free(aphePtr);free(errPtr);}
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
    trueGeocentricPosition,
    meanApsides,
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
