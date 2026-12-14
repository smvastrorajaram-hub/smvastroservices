package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.text.Editable;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;
import android.widget.EditText;
import android.widget.Toast;

import in.smvastroservices.nativeengine.NativeInputParser;
import in.smvastroservices.nativeengine.SmvNativeCalculationRuntime;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Full-screen native Marriage Matching. The already calculated Horoscope is one
 * partner; the user enters the other partner. Only Porutham + Deep Matching are shown.
 * No individual Horoscope Analysis screen is embedded in this report.
 */
final class NativeMarriageMatchingView {
    private static final String LOCATION_BACKEND="https://smvastroservices.astroservices.workers.dev";
    private static final int HOME=0,INPUT=1,RESULTS=2,BASIC=3,DEEP_MENU=4,DEEP_DETAIL=5,YEAR_MENU=6,YEAR_DETAIL=7,PERSON_MENU=8,PERSON_DETAIL=9;

    private static final class Page {
        final int kind;
        final String key;
        Page(int kind,String key){this.kind=kind;this.key=key==null?"":key;}
    }

    private final Context context;
    private final FrameLayout root;
    private final SmvNativeCalculationRuntime runtime;
    private final JSONObject currentInput;
    private final JSONObject currentResult;
    private final Runnable onClose;
    private final FrameLayout overlay;
    private final Handler mainHandler=new Handler(Looper.getMainLooper());
    private final ExecutorService placeWorker=Executors.newSingleThreadExecutor();
    private final ExecutorService timezoneWorker=Executors.newSingleThreadExecutor();
    private final List<Page> history=new ArrayList<>();

    private boolean english;
    private boolean currentIsBride=false;
    private boolean suppressPlaceWatcher;
    private boolean closed;
    private volatile long locationGeneration;
    private JSONObject matchingResult;
    private TextView pageTitle,status,placeStatus;
    private LinearLayout body;
    private ScrollView bodyScroll;
    private EditText candidateName,candidateDate,candidateTime,candidatePlace;
    private EditText candidateLat,candidateLon,candidateTimezone;
    private LinearLayout placeSuggestions;
    private ScrollView placeSuggestionsScroll;
    private ProgressBar progress;
    private Button calculateButton;

    NativeMarriageMatchingView(Context context,FrameLayout root,SmvNativeCalculationRuntime runtime,
                                JSONObject currentInput,JSONObject currentResult,boolean english,Runnable onClose) {
        this.context=context;
        this.root=root;
        this.runtime=runtime;
        this.currentInput=currentInput;
        this.currentResult=currentResult;
        this.english=english;
        this.onClose=onClose;
        this.overlay=new FrameLayout(context);
        overlay.setBackgroundColor(Color.parseColor("#FFF6E3"));
        String gender=currentInput==null?"":currentInput.optString("gender","");
        currentIsBride="F".equalsIgnoreCase(gender);
    }

    void open() {
        if(root==null||runtime==null||currentInput==null||currentResult==null)return;
        root.addView(overlay,new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
        history.clear();
        history.add(new Page(HOME,""));
        renderPage();
    }

    boolean handleBack() {
        if(closed)return false;
        if(history.size()>1) {
            Page leaving=history.remove(history.size()-1);
            if(leaving.kind==INPUT)locationGeneration++;
            renderPage();
            return true;
        }
        close();
        return true;
    }

    void setLanguage(boolean value) {
        english=value;
        if(!closed)renderPage();
    }

    void close() {
        if(closed)return;
        closed=true;
        locationGeneration++;
        placeWorker.shutdownNow();
        timezoneWorker.shutdownNow();
        mainHandler.removeCallbacksAndMessages(null);
        if(root!=null)root.removeView(overlay);
        if(onClose!=null)onClose.run();
    }

    private String t(String ta,String en){return english?en:ta;}
    private LinearLayout.LayoutParams matchWrap(){return new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT);}

    private void renderPage() {
        overlay.removeAllViews();
        LinearLayout shell=new LinearLayout(context);
        shell.setOrientation(LinearLayout.VERTICAL);
        NativeUi.stylePage(shell);
        overlay.addView(shell,new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));

        Page page=history.get(history.size()-1);
        LinearLayout toolbar=new LinearLayout(context);
        toolbar.setOrientation(LinearLayout.HORIZONTAL);
        toolbar.setGravity(Gravity.CENTER_VERTICAL);
        Button back=new Button(context);
        back.setText(page.kind==HOME?t("மூடு","Close"):t("← பின்","← Back"));
        NativeUi.styleChoice(back,page.kind!=HOME);
        back.setMinHeight(NativeUi.dpValue(context,42));
        back.setOnClickListener(v->handleBack());
        toolbar.addView(back,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        pageTitle=new TextView(context);
        pageTitle.setTextSize(18);
        pageTitle.setTextColor(NativeUi.INK);
        pageTitle.setGravity(Gravity.CENTER);
        pageTitle.setTypeface(Typeface.create("serif",Typeface.BOLD));
        toolbar.addView(pageTitle,new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f));
        TextView mark=label("SMV",12,true);
        mark.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
        toolbar.addView(mark);
        shell.addView(toolbar,matchWrap());
        View divider=new View(context);
        divider.setBackgroundColor(NativeUi.BORDER_GOLD);
        LinearLayout.LayoutParams dp=new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,NativeUi.dpValue(context,2));
        dp.topMargin=NativeUi.dpValue(context,8);dp.bottomMargin=NativeUi.dpValue(context,8);
        shell.addView(divider,dp);

        bodyScroll=new ScrollView(context);
        bodyScroll.setFillViewport(true);
        body=new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        bodyScroll.addView(body,new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        shell.addView(bodyScroll,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,0,1f));
        status=label("",12,false);
        shell.addView(status,matchWrap());

        if(page.kind==HOME)renderHome();
        else if(page.kind==INPUT)renderCandidateInput();
        else if(page.kind==RESULTS)renderResultsMenu();
        else if(page.kind==BASIC)renderBasic();
        else if(page.kind==DEEP_MENU)renderDeepMenu();
        else if(page.kind==DEEP_DETAIL)renderDeepDetail(page.key);
        else if(page.kind==YEAR_MENU)renderYearMenu();
        else if(page.kind==YEAR_DETAIL)renderYearDetail(page.key);
        else if(page.kind==PERSON_MENU)renderPersonMenu(page.key);
        else if(page.kind==PERSON_DETAIL)renderPersonDetail(page.key);
    }

    private void setTitle(String ta,String en){pageTitle.setText(t(ta,en));}

    private void renderHome() {
        setTitle("திருமணப் பொருத்தம்","Marriage Matching");
        addMessage(t("தற்போது கணக்கிட்டுள்ள ஜாதகம் முதல் நபராகப் பயன்படுத்தப்படும். அதன் பிறகு மற்ற நபரின் பிறப்பு விவரங்களை உள்ளிட்டு இரு ஜாதகங்களையும் ஒப்பிடலாம்.",
                "Your currently calculated Horoscope is used as the first chart. Enter the other person's birth details to compare both charts."));
        JSONObject chart=currentResult.optJSONObject("chart");
        String moon=chart==null?"—":chart.optString("moonNakshatra","—")+" • "+chart.optString("moonRasi","—");
        addKeyValue(currentInput.optString("name",currentInput.optString("nativeName","—")),
                t("தற்போதைய ஜாதகம்","Current Horoscope"));
        addKeyValue(moon,t("தற்போதைய ஜாதகத்தின் சந்திர நிலை","Current chart Moon details"));
        addSelector(t("இந்த ஜாதகம் மணமகள்","Current chart is Bride"),t("அடுத்து மணமகன் விவரங்களை உள்ளிடவும்","Next enter the Groom's details"),
                ()->{currentIsBride=true;push(INPUT,"");});
        addSelector(t("இந்த ஜாதகம் மணமகன்","Current chart is Groom"),t("அடுத்து மணமகள் விவரங்களை உள்ளிடவும்","Next enter the Bride's details"),
                ()->{currentIsBride=false;push(INPUT,"");});
    }

    private void renderCandidateInput() {
        setTitle("மற்றொரு ஜாதக விவரம்","Other Partner's Birth Details");
        String role=currentIsBride?t("மணமகன்","Groom"):t("மணமகள்","Bride");
        addMessage(t("தற்போதைய ஜாதகம்: ", "Current chart: ")+(currentIsBride?t("மணமகள்","Bride"):t("மணமகன்","Groom"))
                +" • "+t("இப்போது உள்ளிடுவது: ","Now entering: ")+role);
        TextView nameLabel=label(t("ஜாதகர் பெயர் / Native Name","Native Name"),13,true);
        body.addView(nameLabel,matchWrap());
        candidateName=field(t("பெயரை உள்ளிடவும்","Enter name"));
        body.addView(candidateName,matchWrap());
        body.addView(label(t("பிறந்த தேதி / Birth Date","Birth Date"),13,true),matchWrap());
        candidateDate=field("DD/MM/YYYY");
        candidateDate.setHint("DD/MM/YYYY");
        NativeInputParser.attachDateMask(candidateDate);
        body.addView(candidateDate,matchWrap());
        body.addView(label(t("பிறந்த நேரம் / Birth Time","Birth Time"),13,true),matchWrap());
        candidateTime=field("HH:MM:SS");
        candidateTime.setHint("HH:MM:SS");
        NativeInputParser.attachTimeMask(candidateTime);
        body.addView(candidateTime,matchWrap());
        body.addView(label(t("பிறந்த இடம் / Birth Place","Birth Place"),13,true),matchWrap());
        candidatePlace=field(t("ஊர் / நகரம் பெயரைத் தட்டச்சு செய்யவும்","Type town or city name"));
        candidatePlace.setHint(t("குறைந்தது இரண்டு எழுத்துகள்","At least two characters"));
        body.addView(candidatePlace,matchWrap());

        placeSuggestionsScroll=new ScrollView(context);
        placeSuggestions=new LinearLayout(context);
        placeSuggestions.setOrientation(LinearLayout.VERTICAL);
        placeSuggestionsScroll.addView(placeSuggestions,new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        placeSuggestionsScroll.setVisibility(View.GONE);
        LinearLayout.LayoutParams suggestionParams=matchWrap();
        suggestionParams.height=NativeUi.dpValue(context,185);
        body.addView(placeSuggestionsScroll,suggestionParams);
        placeStatus=label(t("இடத்தைத் தேர்ந்தெடுக்கவும்; நேர மண்டலம் தானாக நிரப்பப்படும்.","Select the birth place; timezone will be filled automatically."),12,false);
        NativeUi.styleStatus(placeStatus);
        body.addView(placeStatus,matchWrap());

        candidateLat=field("Latitude");candidateLat.setVisibility(View.GONE);
        candidateLon=field("Longitude");candidateLon.setVisibility(View.GONE);
        candidateTimezone=field("Timezone");candidateTimezone.setVisibility(View.GONE);
        body.addView(candidateLat,matchWrap());body.addView(candidateLon,matchWrap());body.addView(candidateTimezone,matchWrap());
        attachPlaceSearch();

        calculateButton=new Button(context);
        calculateButton.setText(t("இரு ஜாதகங்களையும் கணக்கிடு","Calculate Both Charts"));
        NativeUi.styleButton(calculateButton);
        calculateButton.setOnClickListener(v->calculateMatching());
        LinearLayout.LayoutParams buttonParams=matchWrap();
        buttonParams.topMargin=NativeUi.dpValue(context,12);
        body.addView(calculateButton,buttonParams);
        progress=new ProgressBar(context);
        progress.setVisibility(View.GONE);
        body.addView(progress,matchWrap());
        addMessage(t("நட்சத்திரப் பொருத்தம் மற்றும் Deep Marriage Matching Analysis மட்டும் கணக்கிடப்படும். தனி Horoscope Analysis இங்கு சேர்க்கப்படாது.",
                "Only Basic Porutham and Deep Marriage Matching Analysis are calculated here. Individual Horoscope Analysis is not included."));
    }

    private void attachPlaceSearch() {
        candidatePlace.addTextChangedListener(new TextWatcher(){
            @Override public void beforeTextChanged(CharSequence s,int start,int count,int after){}
            @Override public void onTextChanged(CharSequence s,int start,int before,int count){}
            @Override public void afterTextChanged(Editable value){
                if(suppressPlaceWatcher)return;
                long generation=++locationGeneration;
                candidateLat.setText("");candidateLon.setText("");candidateTimezone.setText("");
                placeStatus.setText(t("இடத் தரவு தேடப்படுகிறது…","Searching birth places…"));
                placeSuggestions.removeAllViews();
                placeSuggestionsScroll.setVisibility(View.GONE);
                String query=value==null?"":value.toString().trim();
                if(query.length()<2){placeStatus.setText(t("குறைந்தது இரண்டு எழுத்துகள் உள்ளிடவும்.","Enter at least two characters."));return;}
                placeWorker.submit(()->{
                    List<JSONObject> rows;
                    try{rows=NativeOfflinePlaceSearch.search(context,query,45);}
                    catch(Exception error){rows=new ArrayList<>();}
                    List<JSONObject> found=rows;
                    mainHandler.post(()->renderPlaceSuggestions(query,generation,found));
                });
            }
        });
    }

    private void renderPlaceSuggestions(String query,long generation,List<JSONObject> rows) {
        if(closed||history.isEmpty()||history.get(history.size()-1).kind!=INPUT
                ||generation!=locationGeneration||candidatePlace==null
                ||!candidatePlace.getText().toString().trim().equals(query))return;
        placeSuggestions.removeAllViews();
        if(rows==null||rows.isEmpty()) {
            placeStatus.setText(t("இடம் கிடைக்கவில்லை. வேறு பெயரை முயற்சிக்கவும்.","No place found. Try another spelling."));
            placeSuggestionsScroll.setVisibility(View.GONE);
            return;
        }
        for(JSONObject place:rows) {
            TextView item=label(place.optString("place",query),14,true);
            item.setBackground(NativeUi.inputBackground(context));
            item.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,8),
                    NativeUi.dpValue(context,10),NativeUi.dpValue(context,8));
            item.setOnClickListener(v->selectPlace(place));
            LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,4);
            placeSuggestions.addView(item,lp);
        }
        placeSuggestionsScroll.setVisibility(View.VISIBLE);
        placeStatus.setText(t(rows.size()+" இடங்கள் கிடைத்தன. ஒன்றைத் தேர்ந்தெடுக்கவும்.",
                rows.size()+" places found. Select one."));
    }

    private void selectPlace(JSONObject place) {
        locationGeneration++;
        String placeName=place.optString("place","");
        double lat=place.optDouble("latitude",Double.NaN),lon=place.optDouble("longitude",Double.NaN);
        if(!Double.isFinite(lat)||!Double.isFinite(lon)) {
            placeStatus.setText(t("இந்த இடத்திற்கான coordinates கிடைக்கவில்லை.","Coordinates are unavailable for this place."));
            return;
        }
        suppressPlaceWatcher=true;
        candidatePlace.setText(placeName);
        suppressPlaceWatcher=false;
        candidateLat.setText(String.valueOf(lat));
        candidateLon.setText(String.valueOf(lon));
        placeSuggestionsScroll.setVisibility(View.GONE);
        String zone=place.optString("timezone","").trim();
        if(!zone.isEmpty()) {
            candidateTimezone.setText(zone);
            placeStatus.setText(t("தேர்ந்தெடுத்த இடம்: ","Selected place: ")+placeName+" • "+zone);
            return;
        }
        placeStatus.setText(t("Time Zone உறுதிப்படுத்தப்படுகிறது…","Resolving timezone…"));
        timezoneWorker.submit(()->{
            try {
                String url=LOCATION_BACKEND+"/api/locations/timezone?lat="+
                        URLEncoder.encode(String.valueOf(lat),"UTF-8")+"&lng="+
                        URLEncoder.encode(String.valueOf(lon),"UTF-8");
                HttpURLConnection c=(HttpURLConnection)new URL(url).openConnection();
                c.setRequestMethod("GET");c.setConnectTimeout(3500);c.setReadTimeout(4500);
                c.setRequestProperty("Accept","application/json");
                JSONObject data;
                try {
                    int code=c.getResponseCode();
                    if(code<200||code>=300)throw new Exception("Timezone HTTP "+code);
                    StringBuilder raw=new StringBuilder();
                    try(BufferedReader reader=new BufferedReader(new InputStreamReader(c.getInputStream(),StandardCharsets.UTF_8))){
                        String line;while((line=reader.readLine())!=null)raw.append(line);
                    }
                    data=new JSONObject(raw.toString());
                } finally {c.disconnect();}
                String timezone=data.optString("timezoneId",data.optString("timezone","")).trim();
                if(!data.optBoolean("ok")||timezone.isEmpty())throw new Exception("Timezone unavailable");
                mainHandler.post(()->{
                    if(closed||candidatePlace==null||!candidatePlace.getText().toString().trim().equals(placeName))return;
                    candidateTimezone.setText(timezone);
                    placeStatus.setText(t("தேர்ந்தெடுத்த இடம்: ","Selected place: ")+placeName+" • "+timezone);
                });
            } catch(Exception error) {
                mainHandler.post(()->{
                    if(closed||candidatePlace==null||!candidatePlace.getText().toString().trim().equals(placeName))return;
                    placeStatus.setText(t("இந்த இடத்தின் Time Zone பெற இணைய இணைப்பு தேவை.","Internet is required to resolve this place's timezone."));
                });
            }
        });
    }

    private void calculateMatching() {
        if(runtime==null||candidateName==null)return;
        String n=candidateName.getText().toString().trim();
        String date=candidateDate.getText().toString().trim();
        String time=candidateTime.getText().toString().trim();
        String lat=candidateLat.getText().toString().trim();
        String lon=candidateLon.getText().toString().trim();
        String zone=candidateTimezone.getText().toString().trim();
        if(n.isEmpty()){candidateName.setError(t("பெயரை உள்ளிடவும்","Enter a name"));return;}
        if(lat.isEmpty()||lon.isEmpty()||zone.isEmpty()) {
            placeStatus.setText(t("பிறந்த இடத்தைப் பட்டியலிலிருந்து தேர்ந்தெடுக்கவும்.","Select the birth place from the suggestions."));
            candidatePlace.requestFocus();return;
        }
        try {
            JSONObject other=NativeInputParser.createInput(date,time,lat,lon,zone,"ta",n);
            other.put("gender",currentIsBride?"M":"F");
            JSONObject current=new JSONObject(currentInput.toString());
            current.put("gender",currentIsBride?"F":"M");
            JSONObject bride=currentIsBride?current:other;
            JSONObject groom=currentIsBride?other:current;
            Date now=new Date();
            String referenceDate=new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(now);
            JSONObject request=new JSONObject();
            request.put("bride",bride);
            request.put("groom",groom);
            request.put("language",english?"en":"ta");
            request.put("referenceDate",referenceDate);
            request.put("referenceTimestamp",System.currentTimeMillis());
            calculateButton.setEnabled(false);
            progress.setVisibility(View.VISIBLE);
            status.setText(t("இரு ஜாதகங்களின் கணக்கீடு மற்றும் 15 ஆண்டு ஒப்பீடு நடைபெறுகிறது…",
                    "Calculating both charts and the 15-year comparison…"));
            runtime.matching(request).whenComplete((value,error)->mainHandler.post(()->{
                if(closed)return;
                calculateButton.setEnabled(true);
                progress.setVisibility(View.GONE);
                if(error!=null||value==null||!value.optBoolean("ok")) {
                    status.setText(t("திருமணப் பொருத்தக் கணக்கீடு முடியவில்லை.","Marriage Matching calculation failed."));
                    addMessage(rootMessage(error));
                    return;
                }
                matchingResult=value;
                history.add(new Page(RESULTS,""));
                renderPage();
            }));
        } catch(Exception error) {
            status.setText(t("பிறப்பு விவரங்களைச் சரிபார்க்கவும்.","Please verify the birth details."));
            Toast.makeText(context,String.valueOf(error.getMessage()),Toast.LENGTH_LONG).show();
        }
    }

    private String rootMessage(Throwable error) {
        if(error==null)return t("முழுமையான கணக்கீட்டு முடிவு கிடைக்கவில்லை.","A complete calculation result was not returned.");
        Throwable e=error;while(e.getCause()!=null)e=e.getCause();
        return String.valueOf(e.getMessage());
    }

    private void renderResultsMenu() {
        setTitle("திருமணப் பொருத்த அறிக்கை","Marriage Matching Report");
        JSONObject basic=matchingResult==null?null:matchingResult.optJSONObject("basic");
        if(basic!=null) {
            JSONObject stars=basic.optJSONObject("stars");
            addMessage((stars==null?"":stars.optString("bride")+" / "+stars.optString("groom")+" • ")
                    +basic.optInt("score")+"/"+basic.optInt("maxScore")+" "+t("பொருத்தங்கள்","Poruthams"));
        }
        addSelector(t("அடிப்படை நட்சத்திரப் பொருத்தம்","Basic Nakshatra Porutham"),
                t("பொருத்த அட்டவணை மற்றும் கவனிக்க வேண்டிய குறிப்புகள்","Porutham table and review notes"),
                ()->push(BASIC,""));
        addSelector(t("Deep Marriage Matching Analysis","Deep Marriage Matching Analysis"),
                t("இரு ஜாதகங்களின் உறவு ஆதாரம், 15 ஆண்டு வாழ்க்கை ஒப்பீடு","Combined relationship evidence and 15-year life comparison"),
                ()->push(DEEP_MENU,""));
        addMessage(t("இந்த அறிக்கையில் தனிநபர் Horoscope Analysis சேர்க்கப்படவில்லை.","Individual Horoscope Analysis is not included in this report."));
    }

    private void renderBasic() {
        setTitle("அடிப்படை நட்சத்திரப் பொருத்தம்","Basic Nakshatra Porutham");
        JSONObject basic=matchingResult.optJSONObject("basic");
        if(basic==null){addMessage(t("அடிப்படை பொருத்தத் தரவு கிடைக்கவில்லை.","Basic matching data is unavailable."));return;}
        addMessage(basic.optInt("score")+"/"+basic.optInt("maxScore")+" "+t("பொருத்தங்கள்","Poruthams"));
        JSONObject stars=basic.optJSONObject("stars");
        if(stars!=null) {
            addKeyValue(stars.optString("bride")+" • "+t("பாதம்","Pada")+" "+stars.optString("bridePada"),t("மணமகள் ஜன்ம நட்சத்திரம்","Bride Birth Star"));
            addKeyValue(stars.optString("groom")+" • "+t("பாதம்","Pada")+" "+stars.optString("groomPada"),t("மணமகன் ஜன்ம நட்சத்திரம்","Groom Birth Star"));
        }
        JSONArray rows=basic.optJSONArray("rows");
        renderTable(rows);
        JSONObject nadi=basic.optJSONObject("nadi");
        if(nadi!=null)addKeyValue(nadi.optString("detail")+" • "+(nadi.optBoolean("ok")?t("பொருந்துகிறது","Compatible"):t("மீளாய்வு தேவை","Needs review")),
                t("நாடி பொருத்தம்","Nadi Porutham"));
        JSONObject signs=basic.optJSONObject("moonSigns");
        if(signs!=null)addKeyValue(signs.optString("bride")+" / "+signs.optString("groom")+" • "+signs.optInt("distance"),
                t("சந்திர ராசி ஒப்பீடு","Moon Sign Comparison"));
        JSONArray critical=basic.optJSONArray("critical");
        for(int i=0;critical!=null&&i<critical.length();i++)addMessage(critical.optString(i));
        addMessage(t("பொருத்த மதிப்பெண் மட்டும் வைத்து இறுதி முடிவு செய்ய வேண்டாம்; Deep Marriage Matching Analysis-இல் இரு ஜாதகங்களின் கூடுதல் ஆதாரங்களையும் பார்க்கவும்.",
                "Do not use the score alone as a final decision; review the additional evidence in Deep Marriage Matching Analysis."));
    }

    private void renderDeepMenu() {
        setTitle("Deep Marriage Matching","Deep Marriage Matching");
        JSONObject deep=matchingResult.optJSONObject("deep");
        if(deep!=null)addMessage(deep.optString("summary"));
        addSelector(t("மணமகள் – ஆழமான ஆய்வு","Bride – Deep Analysis"),
                t("முதலில் ஒரு ஜாதகப் பகுதி அல்லது வாழ்க்கைப் பலனைத் தேர்ந்தெடுக்கவும்",
                        "Choose one chart-evidence section or life-prediction domain"),
                ()->push(PERSON_MENU,"bride"));
        addSelector(t("மணமகன் – ஆழமான ஆய்வு","Groom – Deep Analysis"),
                t("முதலில் ஒரு ஜாதகப் பகுதி அல்லது வாழ்க்கைப் பலனைத் தேர்ந்தெடுக்கவும்",
                        "Choose one chart-evidence section or life-prediction domain"),
                ()->push(PERSON_MENU,"groom"));
        addSelector(t("இரு ஜாதகங்களின் கூட்டு உறவு ஆய்வு","Combined Relationship Analysis"),
                t("முக்கிய உறவு காரணிகள் மற்றும் பரஸ்பர ஒத்திசைவு","Key relationship factors and mutual compatibility"),
                ()->push(DEEP_DETAIL,"overview"));
        addSelector(t("15 ஆண்டு திருமண வாழ்க்கை ஒப்பீடு","15-Year Married-Life Comparison"),
                t("ஒவ்வொரு ஆண்டின் தசா–புக்தி, கோச்சாரம், கூட்டு காலங்கள்","Annual Dasha–Bhukti, transits and shared periods"),
                ()->push(YEAR_MENU,""));
    }

    private void renderDeepDetail(String key) {
        setTitle("கூட்டு உறவு ஆய்வு","Combined Relationship Analysis");
        JSONObject deep=matchingResult.optJSONObject("deep");
        if(deep!=null) {
            addMessage(deep.optString("summary"));
            renderTable(deep.optJSONArray("overview"));
        }
    }

    private void renderPersonMenu(String person) {
        boolean bride="bride".equals(person);
        setTitle(bride?"மணமகள் ஆழமான ஆய்வு":"மணமகன் ஆழமான ஆய்வு",
                bride?"Bride – Deep Analysis":"Groom – Deep Analysis");
        JSONObject deep=matchingResult.optJSONObject("deep");
        JSONObject chartEvidence=deep==null?null:deep.optJSONObject(person);
        if(chartEvidence!=null) {
            addKeyValue(chartEvidence.optString("star")+" • "+chartEvidence.optString("moonSign"),
                    t("ஜன்ம நட்சத்திரம் / சந்திர ராசி","Birth Star / Moon Sign"));
        }
        addSelector(t("ஜாதக ஆதாரங்கள்","Natal Chart Evidence"),
                t("ஏழாம் பாவம், நவாம்சம், செவ்வாய், கிரக பலம் மற்றும் உறவு காரணிகள்",
                        "Seventh house, Navamsa, Mars, planetary strength and relationship factors"),
                ()->push(PERSON_DETAIL,person+"|evidence"));

        JSONObject predictions=matchingResult.optJSONObject("predictions");
        JSONObject domains=predictions==null?null:predictions.optJSONObject(person);
        if(domains==null||domains.length()==0) {
            addMessage(t("தொடர்புடைய 15 ஆண்டு வாழ்க்கைப் பலன் தரவு கிடைக்கவில்லை.",
                    "No related 15-year life-prediction data is available."));
            return;
        }
        Iterator<String> keys=domains.keys();
        while(keys.hasNext()) {
            String area=keys.next();
            JSONObject report=domains.optJSONObject(area);
            if(report==null)continue;
            String title=report.optString("title",area);
            addSelector(title,t("இந்த ஒரு பகுதியின் 15 ஆண்டு பலன் விவரம்",
                            "View the 15-year reading for this domain only"),
                    ()->push(PERSON_DETAIL,person+"|"+area));
        }
    }

    private void renderPersonDetail(String key) {
        int separator=key.indexOf('|');
        if(separator<0) {
            addMessage(t("தேர்ந்தெடுத்த பகுதி அடையாளம் செல்லாது.","The selected section key is invalid."));
            return;
        }
        String person=key.substring(0,separator);
        String section=key.substring(separator+1);
        boolean bride="bride".equals(person);
        if("evidence".equals(section)) {
            setTitle(bride?"மணமகள் ஜாதக ஆதாரம்":"மணமகன் ஜாதக ஆதாரம்",
                    bride?"Bride – Natal Evidence":"Groom – Natal Evidence");
            JSONObject deep=matchingResult.optJSONObject("deep");
            JSONObject chartEvidence=deep==null?null:deep.optJSONObject(person);
            if(chartEvidence==null) {
                addMessage(t("ஜாதக ஆதாரம் கிடைக்கவில்லை.","Natal chart evidence is unavailable."));
                return;
            }
            addKeyValue(chartEvidence.optString("star")+" • "+chartEvidence.optString("moonSign"),
                    t("ஜன்ம நட்சத்திரம் / சந்திர ராசி","Birth Star / Moon Sign"));
            renderTable(chartEvidence.optJSONArray("items"));
            return;
        }
        JSONObject predictions=matchingResult.optJSONObject("predictions");
        JSONObject domains=predictions==null?null:predictions.optJSONObject(person);
        JSONObject report=domains==null?null:domains.optJSONObject(section);
        if(report==null) {
            addMessage(t("இந்த வாழ்க்கைப் பகுதியின் கணக்கீட்டு விவரம் கிடைக்கவில்லை.",
                    "The selected life-domain report is unavailable."));
            return;
        }
        String title=report.optString("title",section);
        setTitle(title,title);
        addKeyValue(report.optString("band"),t("பலன் வலிமை","Support level"));
        JSONArray sections=report.optJSONArray("sections");
        for(int i=0;sections!=null&&i<sections.length();i++) {
            JSONObject item=sections.optJSONObject(i);
            if(item==null)continue;
            TextView heading=label(item.optString("title"),15,true);
            heading.setTextColor(Color.parseColor("#8E1B2E"));
            LinearLayout.LayoutParams lp=matchWrap();
            lp.topMargin=NativeUi.dpValue(context,9);
            body.addView(heading,lp);
            JSONArray paragraphs=item.optJSONArray("paragraphs");
            for(int j=0;paragraphs!=null&&j<paragraphs.length();j++) {
                TextView paragraph=label(paragraphs.optString(j),13,false);
                paragraph.setLineSpacing(NativeUi.dpValue(context,2),1.08f);
                body.addView(paragraph,matchWrap());
            }
        }
    }

    private void renderYearMenu() {
        setTitle("15 ஆண்டு கால அட்டவணை","15-Year Timeline");
        JSONObject timeline=matchingResult.optJSONObject("timeline");
        if(timeline==null) {
            addMessage(t("கால அட்டவணை உருவாகவில்லை: ","Timeline was not generated: ")+matchingResult.optString("timelineError"));
            return;
        }
        addKeyValue(timeline.optString("referenceDate")+" → "+timeline.optString("end"),
                t("ஆய்வு வரம்பு","Review Window"),"");
        JSONArray years=timeline.optJSONArray("transitYears");
        for(int i=0;years!=null&&i<years.length();i++) {
            JSONObject y=years.optJSONObject(i);if(y==null)continue;
            String title=t("ஆண்டு ","Year ")+y.optInt("year")+" • "+y.optString("from")+" → "+y.optString("to");
            addSelector(title,t("இருவரின் தசா–புக்தி மற்றும் கோச்சார விவரம்","Both partners' Dasha–Bhukti and transit details"),
                    ()->push(YEAR_DETAIL,String.valueOf(y.optInt("year"))));
        }
        addSelector(t("முழு 15 ஆண்டு தசா ஒத்திசைவு","Full 15-Year Dasha Synchronisation"),
                t("இருவரின் ஒரே நேர காலப்பகுதிகள்","Overlapping Dasha periods for both"),
                ()->push(YEAR_DETAIL,"shared"));
    }

    private void renderYearDetail(String key) {
        JSONObject timeline=matchingResult.optJSONObject("timeline");
        if(timeline==null){addMessage(t("கால அட்டவணை கிடைக்கவில்லை.","Timeline unavailable."));return;}
        if("shared".equals(key)) {
            setTitle("இருவரின் தசா ஒத்திசைவு","Shared Dasha Periods");
            renderTable(timeline.optJSONArray("sharedPeriods"));
            return;
        }
        int year;
        try{year=Integer.parseInt(key);}catch(Exception error){year=-1;}
        JSONArray years=timeline.optJSONArray("transitYears");
        JSONObject selected=null;
        for(int i=0;years!=null&&i<years.length();i++) {
            JSONObject x=years.optJSONObject(i);
            if(x!=null&&x.optInt("year")==year){selected=x;break;}
        }
        if(selected==null){addMessage(t("தேர்ந்தெடுத்த ஆண்டு கிடைக்கவில்லை.","Selected year is unavailable."));return;}
        setTitle(t("ஆண்டு ","Year ")+year+" • "+selected.optString("from")+" → "+selected.optString("to"),
                "Year "+year+" • "+selected.optString("from")+" → "+selected.optString("to"));
        JSONObject periods=selected.optJSONObject("periods");
        if(periods!=null) {
            TextView brideHeading=label(t("மணமகள் தசா–புக்தி","Bride Dasha–Bhukti"),15,true);
            body.addView(brideHeading,matchWrap());
            renderTable(periods.optJSONArray("bride"));
            TextView groomHeading=label(t("மணமகன் தசா–புக்தி","Groom Dasha–Bhukti"),15,true);
            body.addView(groomHeading,matchWrap());
            renderTable(periods.optJSONArray("groom"));
            TextView overlapHeading=label(t("இருவரின் ஒரே நேர காலங்கள்","Overlapping Periods"),15,true);
            body.addView(overlapHeading,matchWrap());
            renderTable(periods.optJSONArray("overlap"));
        }
        JSONObject narrative=selected.optJSONObject("narrative");
        if(narrative!=null) {
            renderNarrativeRows(t("மணமகள் – தசா–புக்தி வாழ்க்கைப் பலன்","Bride – Dasha–Bhukti Reading"),
                    narrative.optJSONArray("bride"));
            renderNarrativeRows(t("மணமகன் – தசா–புக்தி வாழ்க்கைப் பலன்","Groom – Dasha–Bhukti Reading"),
                    narrative.optJSONArray("groom"));
            JSONObject transitNarrative=narrative.optJSONObject("transit");
            if(transitNarrative!=null) {
                renderNarrativeRows(t("மணமகள் – கோச்சாரப் பலன்","Bride – Transit Reading"),
                        transitNarrative.optJSONArray("bride"));
                renderNarrativeRows(t("மணமகன் – கோச்சாரப் பலன்","Groom – Transit Reading"),
                        transitNarrative.optJSONArray("groom"));
            }
            renderNarrativeRows(t("இருவரும் இணைந்து கவனிக்க வேண்டிய நிகழ்வுகள்","Shared Relationship Considerations"),
                    narrative.optJSONArray("shared"));
        }
        TextView transitHeading=label(t("இருவரின் கோச்சார நிலைகள்","Both Partners' Transit Positions"),15,true);
        body.addView(transitHeading,matchWrap());
        renderTable(selected.optJSONArray("transits"));
        TextView eventsHeading=label(t("பெயர்ச்சி நிகழ்வுகள்","Ingress Events"),15,true);
        body.addView(eventsHeading,matchWrap());
        renderTable(selected.optJSONArray("events"));
        addMessage(t("இவை கணக்கிடப்பட்ட தசா–புக்தி மற்றும் கோச்சார நிலைகளின் பாரம்பரிய ஜோதிட விளக்கங்கள். நிகழ்வுகள் உறுதி செய்யப்பட்ட தேதிகள் அல்ல.",
                "These are traditional astrological interpretations of calculated Dasha–Bhukti and transit positions, not guaranteed event dates."));
    }

    private void renderNarrativeRows(String title,JSONArray rows) {
        if(rows==null||rows.length()==0)return;
        TextView heading=label(title,15,true);
        heading.setTextColor(Color.parseColor("#8E1B2E"));
        LinearLayout.LayoutParams headingParams=matchWrap();
        headingParams.topMargin=NativeUi.dpValue(context,9);
        body.addView(heading,headingParams);
        for(int i=0;i<rows.length();i++) {
            Object item=rows.opt(i);
            String text="";
            if(item instanceof JSONObject) {
                JSONObject row=(JSONObject)item;
                String from=row.optString("from","");
                String to=row.optString("to","");
                String range=from.isEmpty()?"":from+(to.isEmpty()?"":" → "+to)+" • ";
                text=range+row.optString("text","");
            } else if(item!=null&&item!=JSONObject.NULL) {
                text=String.valueOf(item);
            }
            if(text.trim().isEmpty())continue;
            TextView paragraph=label(text,13,false);
            paragraph.setLineSpacing(NativeUi.dpValue(context,2),1.08f);
            paragraph.setBackground(NativeUi.inputBackground(context));
            paragraph.setPadding(NativeUi.dpValue(context,9),NativeUi.dpValue(context,7),
                    NativeUi.dpValue(context,9),NativeUi.dpValue(context,7));
            LinearLayout.LayoutParams lp=matchWrap();
            lp.bottomMargin=NativeUi.dpValue(context,5);
            body.addView(paragraph,lp);
        }
    }

    private void push(int kind,String key) {
        history.add(new Page(kind,key));
        renderPage();
    }

    private void addSelector(String title,String subtitle,Runnable action) {
        LinearLayout row=new LinearLayout(context);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setBackground(NativeUi.inputBackground(context));
        row.setPadding(NativeUi.dpValue(context,13),NativeUi.dpValue(context,10),
                NativeUi.dpValue(context,13),NativeUi.dpValue(context,10));
        row.setClickable(true);row.setFocusable(true);
        TextView heading=label(title,15,true);
        TextView detail=label(subtitle,12,false);
        detail.setTextColor(NativeUi.MUTED);
        row.addView(heading,matchWrap());row.addView(detail,matchWrap());
        row.setOnClickListener(v->action.run());
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,8);
        body.addView(row,lp);
    }

    private void addMessage(String value) {
        TextView v=label(value,13,false);
        v.setBackground(NativeUi.inputBackground(context));
        v.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,9),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,9));
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,7);
        body.addView(v,lp);
    }

    private void addKeyValue(String value,String title,String unused) { addKeyValue(value,title); }
    private void addKeyValue(String value,String title) {
        LinearLayout row=new LinearLayout(context);row.setOrientation(LinearLayout.VERTICAL);
        row.setBackground(NativeUi.inputBackground(context));
        row.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,7),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,7));
        TextView heading=label(title,12,true);heading.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
        row.addView(heading,matchWrap());row.addView(label(value,14,false),matchWrap());
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,6);
        body.addView(row,lp);
    }

    private void renderTable(JSONArray rows) {
        if(rows==null||rows.length()==0)return;
        JSONObject first=null;
        for(int i=0;i<rows.length();i++)if(rows.optJSONObject(i)!=null){first=rows.optJSONObject(i);break;}
        if(first==null) {
            for(int i=0;i<rows.length();i++)addMessage(String.valueOf(rows.opt(i)));
            return;
        }
        List<String> keys=new ArrayList<>();
        java.util.Iterator<String> iterator=first.keys();while(iterator.hasNext())keys.add(iterator.next());
        HorizontalScrollView scroll=new HorizontalScrollView(context);
        TableLayout table=new TableLayout(context);
        TableRow header=new TableRow(context);
        for(String key:keys)header.addView(NativeUi.tableCell(context,key,true));
        table.addView(header);
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);if(row==null)continue;
            TableRow tr=new TableRow(context);
            for(String key:keys) {
                Object value=row.opt(key);
                String text=value==null||value==JSONObject.NULL?"—":value instanceof JSONObject||value instanceof JSONArray?value.toString():String.valueOf(value);
                TextView cell=NativeUi.tableCell(context,text,false);
                if("ok".equals(key)) {
                    cell.setText(text.equalsIgnoreCase("true")||text.equals("1")?t("✓ பொருந்தும்","✓ Pass"):t("✕ பொருந்தாது","✕ Review"));
                    cell.setTextColor(text.equalsIgnoreCase("true")?Color.rgb(26,112,52):Color.rgb(174,45,45));
                }
                tr.addView(cell);
            }
            table.addView(tr);
        }
        scroll.addView(table);
        LinearLayout.LayoutParams lp=matchWrap();lp.bottomMargin=NativeUi.dpValue(context,8);
        body.addView(scroll,lp);
    }

    private EditText field(String hint) {
        EditText field=new EditText(context);
        NativeUi.styleField(field);
        field.setHint(hint);
        return field;
    }

    private TextView label(String value,int size,boolean bold) {
        TextView v=new TextView(context);
        v.setText(value==null?"":value);v.setTextSize(size);v.setTextColor(NativeUi.INK);
        if(bold)v.setTypeface(Typeface.create("serif",Typeface.BOLD));
        v.setPadding(0,NativeUi.dpValue(context,4),0,NativeUi.dpValue(context,4));
        return v;
    }
}