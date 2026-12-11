package in.smvastroservices.horoscope;
import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;
final class NativeWorldwidePlaceSearch {
 private static final String ASSET_ROOT="native/places/worldwide/";
 private static final Object CACHE_LOCK=new Object();
 private static final int MAX_CACHED_SHARDS=8;
 private static final String[] STOP_WORDS={"of","the","state","province","territory"};
 private static final LinkedHashMap<String,IndexedShard> SHARD_CACHE=new LinkedHashMap<String,IndexedShard>(12,.75f,true);
 private NativeWorldwidePlaceSearch(){}
 static List<JSONObject> search(Context context,String query,int requestedLimit)throws Exception{
  String needle=normalize(query);if(needle.length()<2)return new ArrayList<>();List<String> words=tokens(needle);
  Map<String,Boolean> keys=new LinkedHashMap<>();for(String w:words)keys.put(shardKey(w),true);
  Map<String,IndexedPlace> candidates=new LinkedHashMap<>();for(String key:keys.keySet())for(IndexedPlace p:loadShard(context,key).places)candidates.putIfAbsent(p.id,p);
  List<Match> matches=new ArrayList<>();for(IndexedPlace p:candidates.values()){
   if(Thread.currentThread().isInterrupted())throw new InterruptedException("Worldwide location search superseded.");
   int score=scorePlace(p,needle,words);if(score<99)matches.add(new Match(p,score));}
  matches.sort(Comparator.comparingInt((Match m)->m.score).thenComparing(Comparator.comparingLong((Match m)->m.place.population).reversed()).thenComparing(m->m.place.name));
  int limit=Math.max(1,Math.min(70,requestedLimit));List<JSONObject> result=new ArrayList<>(Math.min(limit,matches.size()));
  for(int i=0;i<Math.min(limit,matches.size());i++){Match m=matches.get(i);IndexedPlace p=m.place;
   result.add(new JSONObject().put("place",p.displayName).put("latitude",p.latitude).put("longitude",p.longitude).put("timezone",p.timezone)
    .put("timezoneSource","bundled-world-geonames").put("locationSource","offline-world").put("countryCode",p.countryCode)
    .put("_searchScore",m.score).put("_population",p.population));}return result;
 }
 private static IndexedShard loadShard(Context context,String key)throws Exception{
  synchronized(CACHE_LOCK){IndexedShard cached=SHARD_CACHE.get(key);if(cached!=null)return cached;JSONArray rows;
   try(InputStream raw=context.getAssets().open(ASSET_ROOT+key+".json.gz");GZIPInputStream input=new GZIPInputStream(raw);ByteArrayOutputStream output=new ByteArrayOutputStream()){
    byte[] b=new byte[32768];int n;while((n=input.read(b))!=-1)output.write(b,0,n);rows=new JSONArray(output.toString("UTF-8"));}
   List<IndexedPlace> places=new ArrayList<>(rows.length());
   for(int i=0;i<rows.length();i++){if((i&1023)==0&&Thread.currentThread().isInterrupted())throw new InterruptedException("Worldwide shard load superseded.");
    JSONArray row=rows.optJSONArray(i);if(row==null||row.length()<11)continue;
    String id=row.optString(0,"").trim(),name=normalize(row.optString(1,"")),ascii=normalize(row.optString(2,"")),country=normalize(row.optString(4,""));
    if(id.isEmpty()||name.isEmpty()||country.isEmpty())continue;double lat=row.optDouble(6,Double.NaN),lon=row.optDouble(7,Double.NaN);
    if(!Double.isFinite(lat)||Math.abs(lat)>90||!Double.isFinite(lon)||Math.abs(lon)>180)continue;String zone=row.optString(8,"").trim();if(zone.isEmpty())continue;
    List<String> aliases=new ArrayList<>();JSONArray arows=row.optJSONArray(3);if(arows!=null)for(int j=0;j<arows.length();j++){String a=normalize(arows.optString(j,""));if(!a.isEmpty()&&!aliases.contains(a))aliases.add(a);}
    String admin=row.optString(5,"");places.add(new IndexedPlace(id,name,ascii,aliases,normalize(admin),country,joinUnique(row.optString(1,""),admin,row.optString(4,"")),lat,lon,zone,Math.max(0L,row.optLong(9,0L)),row.optString(10,"").trim()));
   }
   IndexedShard loaded=new IndexedShard(places);SHARD_CACHE.put(key,loaded);while(SHARD_CACHE.size()>MAX_CACHED_SHARDS)SHARD_CACHE.remove(SHARD_CACHE.keySet().iterator().next());return loaded;
  }
 }
 private static int scorePlace(IndexedPlace p,String phrase,List<String> words){int full=Math.min(score(p.name,phrase),score(p.asciiName,phrase));full=Math.min(full,scoreAliases(p.aliases,phrase));if(full<99)return full;int total=10;
  for(String w:words){int part=Math.min(score(p.name,w),score(p.asciiName,w));part=Math.min(part,scoreAliases(p.aliases,w));part=Math.min(part,score(p.admin1,w)+4);part=Math.min(part,score(p.country,w)+5);if(part>=99)return 99;total+=part;}return total;}
 private static int scoreAliases(List<String> aliases,String q){int best=99;for(String a:aliases){best=Math.min(best,score(a,q));if(best==0)break;}return best;}
 private static int score(String c,String q){if(c==null||c.isEmpty())return 99;if(c.equals(q))return 0;if(c.startsWith(q))return 1;if(c.contains(" "+q))return 2;if(c.contains(q))return 3;return 99;}
 private static List<String> tokens(String value){List<String> out=new ArrayList<>();for(String w:value.split("\\s+")){if(w.length()<2)continue;boolean skip=false;for(String s:STOP_WORDS)if(s.equals(w)){skip=true;break;}if(!skip&&!out.contains(w))out.add(w);}return out.isEmpty()?java.util.Collections.singletonList(value):out;}
 private static String shardKey(String v){int cp=v.codePointAt(0);return cp>='a'&&cp<='z'?new String(Character.toChars(cp)):"other";}
 private static String normalize(String v){return java.text.Normalizer.normalize(v==null?"":v,java.text.Normalizer.Form.NFKD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();}
 private static String joinUnique(String...parts){Map<String,String> map=new LinkedHashMap<>();for(String p:parts){String s=p==null?"":p.trim(),k=s.toLowerCase(Locale.ROOT);if(!s.isEmpty())map.putIfAbsent(k,s);}StringBuilder out=new StringBuilder();for(String s:map.values()){if(out.length()>0)out.append(", ");out.append(s);}return out.toString();}
 private static final class IndexedShard{final List<IndexedPlace> places;IndexedShard(List<IndexedPlace> p){places=p;}}
 private static final class IndexedPlace{
  final String id,name,asciiName;final List<String> aliases;final String admin1,country,displayName,timezone,countryCode;final double latitude,longitude;final long population;
  IndexedPlace(String id,String name,String ascii,List<String> aliases,String admin,String country,String display,double lat,double lon,String zone,long pop,String cc){
   this.id=id;this.name=name;this.asciiName=ascii;this.aliases=aliases;this.admin1=admin;this.country=country;this.displayName=display;this.latitude=lat;this.longitude=lon;this.timezone=zone;this.population=pop;this.countryCode=cc;}
 }
 private static final class Match{final IndexedPlace place;final int score;Match(IndexedPlace p,int s){place=p;score=s;}}
}
