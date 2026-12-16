/* Date.UTC() reads years 0-99 as 1900-1999. SMV accepts birth years 1-3599, so keep the typed year. */
(()=>{
  if(Date.UTC.__smvFullYear)return;
  const native=Date.UTC;
  const fixed=function(year,month=0,day=1,hour=0,minute=0,second=0,ms=0){
    const y=Math.trunc(Number(year));
    if(!(y>=0&&y<=99))return native(year,month,day,hour,minute,second,ms);
    // 400 Gregorian years are exactly 146097 days.
    return native(y+400,month,day,hour,minute,second,ms)-146097*86400000;
  };
  fixed.__smvFullYear=true;
  Date.UTC=fixed;
})();
