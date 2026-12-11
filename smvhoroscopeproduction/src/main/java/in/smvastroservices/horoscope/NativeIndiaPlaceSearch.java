package in.smvastroservices.horoscope;
import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.GZIPInputStream;
/** Offline lookup over the complete 557,995-record GeoNames dataset via word-token shards. */
final class NativeIndiaPlaceSearch {
 private static final String ASSET_ROOT="native/places/india/";
 private static final Object CACHE_LOCK=new Object();
 private static final int MAX_CACHED_SHARDS=8;
 private static final String[] STOP_WORDS={"state","of","union","territory","district","the"};
 private static final LinkedHashMap<String,IndexedShard> SHARD_CACHE=new LinkedHashMap<String,IndexedShard>(12,.75f,true);
 private NativeIndiaPlaceSearch(){}
 static List<JSONObject> search(Context context,String query,int requestedLimit)throws Exception{
  String needle=normalize(query);if(needle.length()<2)return new ArrayList<>();
  List<String> words=tokens(needle);Map<String,Boolean> keys=new LinkedHashMap<>();
  for(String w:words)keys.put(shardKey(w),true);
  Map<String,IndexedPlace> candidates=new LinkedHashMap<>();
  for(String key:keys.keySet())for(IndexedPlace p:loadShard(context,key).places)candidates.putIfAbsent(p.id,p);
  List<Match> matches=new ArrayList<>();
  for(IndexedPlace p:candidates.values()){
   if(Thread.currentThread().isInterrupted())throw new InterruptedException("India location search superseded.");
   int score=scorePlace(p,needle,words);if(score<99)matches.add(new Match(p,score));
  }
  matches.sort(Comparator.comparingInt((Match m)->m.score).thenComparing(Comparator.comparingLong((Match m)->m.place.population).reversed()).thenComparing(m->m.place.name));
  int limit=Math.max(1,Math.min(70,requestedLimit));List<JSONObject> result=new ArrayList<>(Math.min(limit,matches.size()));
  for(int i=0;i<Math.min(limit,matches.size());i++){
   Match m=matches.get(i);IndexedPlace p=m.place;
   result.add(new JSONObject().put("place",p.displayName).put("latitude",p.latitude).put("longitude",p.longitude)
    .put("timezone",p.timezone).put("timezoneSource","bundled-india-place-data").put("locationSource","offline-india")
    .put("_searchScore",m.score).put("_population",p.population));
  }return result;
 }
 private static IndexedShard loadShard(Context context,String key)throws Exception{
  synchronized(CACHE_LOCK){
   IndexedShard cached=SHARD_CACHE.get(key);if(cached!=null)return cached;JSONArray rows;
   try(InputStream raw=context.getAssets().open(ASSET_ROOT+key+".json.gz");GZIPInputStream input=new GZIPInputStream(raw);ByteArrayOutputStream output=new ByteArrayOutputStream()){
    byte[] b=new byte[32768];int n;while((n=input.read(b))!=-1)output.write(b,0,n);rows=new JSONArray(output.toString(StandardCharsets.UTF_8.name()));
   }
   List<IndexedPlace> places=new ArrayList<>(rows.length());
   for(int i=0;i<rows.length();i++){
    if((i&1023)==0&&Thread.currentThread().isInterrupted())throw new InterruptedException("India shard load superseded.");
    JSONArray row=rows.optJSONArray(i);if(row==null||row.length()<8)continue;
    String id=row.optString(0,"").trim(),name=normalize(row.optString(1,""));if(id.isEmpty()||name.isEmpty())continue;
    String stateRaw=row.optString(2,""),districtRaw=row.optString(3,"");
    double lat=row.optDouble(4,Double.NaN),lon=row.optDouble(5,Double.NaN);
    if(!Double.isFinite(lat)||!Double.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)continue;
    String zone=row.optString(6,"").trim();if(zone.isEmpty())continue;
    List<String> aliases=new ArrayList<>();JSONArray aliasRows=row.optJSONArray(8);
    if(aliasRows!=null)for(int j=0;j<aliasRows.length();j++){String a=normalize(aliasRows.optString(j,""));if(!a.isEmpty()&&!aliases.contains(a))aliases.add(a);}
    String display=joinUnique(row.optString(1,""),cleanAdmin(districtRaw),cleanAdmin(stateRaw),"India");
    places.add(new IndexedPlace(id,name,aliases,normalize(districtRaw),normalize(stateRaw),display,lat,lon,zone,Math.max(0L,row.optLong(7,0L))));
   }
   IndexedShard loaded=new IndexedShard(places);SHARD_CACHE.put(key,loaded);
   while(SHARD_CACHE.size()>MAX_CACHED_SHARDS)SHARD_CACHE.remove(SHARD_CACHE.keySet().iterator().next());
   return loaded;
  }
 }
 private static int scorePlace(IndexedPlace p,String phrase,List<String> words){
  int full=Math.min(score(p.name,phrase),scoreAliases(p.aliases,phrase));if(full<99)return full;int total=10;
  for(String w:words){int part=Math.min(score(p.name,w),scoreAliases(p.aliases,w));part=Math.min(part,score(p.district,w)+3);part=Math.min(part,score(p.state,w)+4);if(part>=99)return 99;total+=part;}return total;
 }
 private static int scoreAliases(List<String> aliases,String q){int best=99;for(String a:aliases){best=Math.min(best,score(a,q));if(best==0)break;}return best;}
 private static int score(String c,String q){if(c==null||c.isEmpty())return 99;if(c.equals(q))return 0;if(c.startsWith(q))return 1;if(c.contains(" "+q))return 2;if(c.contains(q))return 3;return 99;}
 private static List<String> tokens(String value){List<String> out=new ArrayList<>();for(String w:value.split("\\s+"))if(w.length()>=2&&!stop(w)&&!out.contains(w))out.add(w);return out.isEmpty()?java.util.Collections.singletonList(value):out;}
 private static boolean stop(String w){for(String s:STOP_WORDS)if(s.equals(w))return true;return false;}
 private static String shardKey(String value){int cp=value.codePointAt(0);if(cp>='a'&&cp<='z')return new String(Character.toChars(cp));return cp>=0x0B80&&cp<=0x0BFF?"ta":"other";}
 private static String normalize(String value){return Normalizer.normalize(value==null?"":value,Normalizer.Form.NFKD).replaceAll("\\p{M}","").toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+"," ").trim();}
 private static String cleanAdmin(String v){return (v==null?"":v.trim()).replaceFirst("(?i)^(?:State of|Union Territory of)\\s+","").replaceFirst("(?i)\\s+district$","").trim();}
 private static String joinUnique(String...parts){Map<String,String> map=new LinkedHashMap<>();for(String p:parts){String s=p==null?"":p.trim(),k=s.toLowerCase(Locale.ROOT);if(!s.isEmpty())map.putIfAbsent(k,s);}StringBuilder out=new StringBuilder();for(String s:map.values()){if(out.length()>0)out.append(", ");out.append(s);}return out.toString();}
 private static final class IndexedShard{final List<IndexedPlace> places;IndexedShard(List<IndexedPlace> p){places=p;}}
 private static final class IndexedPlace{
  final String id,name;final List<String> aliases;final String district,state,displayName,timezone;final double latitude,longitude;final long population;
  IndexedPlace(String id,String name,List<String> aliases,String district,String state,String display,double lat,double lon,String zone,long pop){
   this.id=id;this.name=name;this.aliases=aliases;this.district=district;this.state=state;this.displayName=display;this.latitude=lat;this.longitude=lon;this.timezone=zone;this.population=pop;}
 }
 private static final class Match{final IndexedPlace place;final int score;Match(IndexedPlace p,int s){place=p;score=s;}}
}
