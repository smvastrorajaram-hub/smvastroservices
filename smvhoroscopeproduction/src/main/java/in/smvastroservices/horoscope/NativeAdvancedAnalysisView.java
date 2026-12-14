package in.smvastroservices.horoscope;

import android.content.Context;
import android.graphics.Typeface;
import android.graphics.Color;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TableLayout;
import android.widget.TableRow;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;

/**
 * Full-screen, one-layer-at-a-time navigation for all five Advanced Analysis headings.
 * The user sees one selector page or one selected report page, never stacked selectors.
 */
final class NativeAdvancedAnalysisView {
    interface PredictionCallback { void onComplete(JSONObject result, Throwable error); }
    interface PredictionLoader { void load(String areaId, PredictionCallback callback); }

    private static final String[] VARGAS = {"D-1","D-2","D-3","D-4","D-7","D-9","D-10","D-12","D-16","D-20","D-24","D-27","D-30","D-40","D-45","D-60"};
    private static final String[] VAR_NAMES = {
            "ராசி / Rasi","ஹோரா / Hora","திரேக்காணம் / Drekkana","சதுர்த்தாம்சம் / Chaturthamsa",
            "சப்தாம்சம் / Saptamsa","நவாம்சம் / Navamsa","தசாம்சம் / Dasamsa","துவாதசாம்சம் / Dwadasamsa",
            "ஷோடசாம்சம் / Shodasamsa","விம்சாம்சம் / Vimsamsa","சதுர்விம்சாம்சம் / Chaturvimsamsa",
            "பாம்சம் / Bhamsa","திரிம்சாம்சம் / Trimsamsa","கவேதாம்சம் / Khavedamsa","அக்ஷவேதாம்சம் / Akshavedamsa","ஷஷ்டியாம்சம் / Shashtiamsa"
    };

    private static final class Item {
        final String key, ta, en;
        Item(String key, String ta, String en) { this.key=key; this.ta=ta; this.en=en; }
        String label(boolean english) { return english ? en : ta; }
    }

    private static final class Page {
        final int level;
        final String main, heading, detail;
        Page(int level, String main, String heading, String detail) {
            this.level=level; this.main=main; this.heading=heading; this.detail=detail;
        }
    }

    private final Context context;
    private final FrameLayout root;
    private final JSONObject result;
    private final JSONObject gochara;
    private final HoroscopeChartView.Style chartStyle;
    private final PredictionLoader loader;
    private final Runnable onClose;
    private final FrameLayout overlay;
    private final List<Page> history = new ArrayList<>();
    private final Map<String, JSONObject> predictionCache = new HashMap<>();
    private boolean english;
    private TextView pageTitle, status;
    private LinearLayout body;
    private ScrollView bodyScroll;
    private boolean closed;

    NativeAdvancedAnalysisView(Context context, FrameLayout root, JSONObject result, JSONObject gochara,
                               boolean english, HoroscopeChartView.Style chartStyle, PredictionLoader loader, Runnable onClose) {
        this.context=context;
        this.root=root;
        this.result=result;
        this.gochara=gochara;
        this.english=english;
        this.chartStyle=chartStyle==null?HoroscopeChartView.Style.SOUTH:chartStyle;
        this.loader=loader;
        this.onClose=onClose;
        overlay=new FrameLayout(context);
        overlay.setBackgroundColor(Color.parseColor("#FFF6E3"));
    }

    void open() {
        if (root==null || result==null) return;
        root.addView(overlay,new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.MATCH_PARENT));
        history.clear();
        history.add(new Page(0,"","",""));
        renderPage();
    }

    boolean handleBack() {
        if (closed) return false;
        if (history.size()>1) {
            history.remove(history.size()-1);
            renderPage();
            return true;
        }
        close();
        return true;
    }

    void setLanguage(boolean english) {
        this.english=english;
        if (!closed) renderPage();
    }

    void close() {
        if (closed) return;
        closed=true;
        if (root!=null) root.removeView(overlay);
        if (onClose!=null) onClose.run();
    }

    private String t(String ta,String en) { return english?en:ta; }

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
        back.setText(page.level==0?t("மூடு","Close"):t("← பின்","← Back"));
        NativeUi.styleChoice(back,page.level!=0);
        back.setMinHeight(NativeUi.dpValue(context,42));
        back.setOnClickListener(v->handleBack());
        toolbar.addView(back,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        pageTitle=new TextView(context);
        pageTitle.setTextSize(18);
        pageTitle.setTypeface(Typeface.create("serif",Typeface.BOLD));
        pageTitle.setTextColor(NativeUi.INK);
        pageTitle.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams titleParams=new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f);
        toolbar.addView(pageTitle,titleParams);
        TextView step=new TextView(context);
        step.setText(page.level==0?"I–V":page.level==1?"2":"3");
        step.setTextSize(12);
        step.setTextColor(NativeUi.MUTED);
        toolbar.addView(step,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        shell.addView(toolbar,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));

        View line=new View(context);
        line.setBackgroundColor(NativeUi.BORDER_GOLD);
        LinearLayout.LayoutParams lineParams=new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,NativeUi.dpValue(context,2));
        lineParams.topMargin=NativeUi.dpValue(context,8);
        lineParams.bottomMargin=NativeUi.dpValue(context,8);
        shell.addView(line,lineParams);

        bodyScroll=new ScrollView(context);
        bodyScroll.setFillViewport(true);
        body=new LinearLayout(context);
        body.setOrientation(LinearLayout.VERTICAL);
        bodyScroll.addView(body,new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        shell.addView(bodyScroll,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,0,1f));
        status=new TextView(context);
        status.setTextSize(12);
        status.setTextColor(NativeUi.MUTED);
        shell.addView(status,new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));

        if(page.level==0) renderMainMenu();
        else if(page.level==1) renderHeadingMenu(page);
        else if(page.level==2) renderSubheadingMenu(page);
        else renderDetailPage(page);
    }

    /**
     * Append the existing I–IV calculation output, in order, to the selected
     * Horoscope result page. This uses the same calculated result object and
     * the same resolvers/renderers as the full-screen Advanced Analysis view.
     */
    void renderInlineBaseSections(LinearLayout target) {
        if (target == null || result == null) return;
        body = target;
        addInlineHeading(mainTitle("I"), true);
        renderInlineMain("I");
        addInlineHeading(mainTitle("II"), true);
        renderInlineMain("II");
        addInlineHeading(mainTitle("III"), true);
        renderInlineMain("III");
        addInlineHeading(mainTitle("IV"), true);
        renderInlineMain("IV");
    }

    private void renderInlineMain(String main) {
        for (Item heading : headings(main)) {
            addInlineHeading(heading.label(english), false);
            List<Item> details = subHeadings(main, heading.key);
            for (Item detail : details) {
                String detailKey = "II".equals(main) ? heading.key : detail.key;
                Object value = resolve(main, heading.key, detailKey);
                if (value == null || value == JSONObject.NULL) continue;
                if (details.size() > 1 || !"all".equals(detail.key)) {
                    addInlineHeading(detail.label(english), false);
                }
                renderInlineValue(main, heading.key, detailKey,
                        detail.label(english), value);
            }
        }
    }

    private void renderInlineValue(String main, String heading, String detail,
                                   String title, Object value) {
        if ("I".equals(main) && "vargas".equals(heading)) {
            renderVarga(value);
        } else if ("IV".equals(main) && "kota".equals(heading)) {
            renderKota(asObject(value));
        } else if ("IV".equals(main) && "sudarshana".equals(heading)) {
            renderSudarshana(asObject(value), detail);
        } else if ("IV".equals(main) && "sarvatobhadra".equals(heading)) {
            renderSarvatobhadra(asObject(value));
        } else {
            renderValue(body, title, value, 0);
        }
        addMethodNote(main, heading, value);
    }

    /**
     * Append only the V) Predictions section. I–IV are deliberately omitted.
     * Categories expand to the existing 43 prediction areas, calculated lazily
     * with the same native prediction engine.
     */
    void renderInlinePredictions(LinearLayout target) {
        if (target == null || result == null) return;
        body = target;
        addInlineHeading(t("V) ஜாதக பலன்கள்", "V) Horoscope Predictions"), true);
        addIntro(t("தேவையான பலன் பகுதியைத் தேர்ந்தெடுக்கவும். அடிப்படை ஜாதக அறிக்கை இதற்கு மேலே தொடர்கிறது.",
                "Choose a prediction area. The Basic Horoscope report remains above this section."));
        LinearLayout selected = new LinearLayout(context);
        selected.setOrientation(LinearLayout.VERTICAL);
        for (Item group : headings("V")) {
            addSelector(group, () -> renderInlinePredictionGroup(selected, group));
        }
        target.addView(selected, matchWrap());
    }

    private void renderInlinePredictionGroup(LinearLayout selected, Item group) {
        selected.removeAllViews();
        body = selected;
        addInlineHeading(group.label(english), false);
        addIntro(t("இந்தப் பிரிவில் தேவையான ஒரு பலனைத் தேர்ந்தெடுக்கவும்.",
                "Choose an individual prediction from this category."));
        LinearLayout detailsHost = new LinearLayout(context);
        detailsHost.setOrientation(LinearLayout.VERTICAL);
        for (Item area : subHeadings("V", group.key)) {
            addSelector(area, () -> loadInlinePrediction(detailsHost, area));
        }
        selected.addView(detailsHost, matchWrap());
    }

    private void loadInlinePrediction(LinearLayout detailsHost, Item area) {
        body = detailsHost;
        detailsHost.removeAllViews();
        addInlineHeading(area.label(english), false);
        JSONObject cached = predictionCache.get(area.key);
        if (cached != null) {
            renderInlinePredictionResult(detailsHost, area.key, cached);
            return;
        }
        if (loader == null) {
            addMessage(t("பலன் கணக்கீட்டு இணைப்பு கிடைக்கவில்லை.",
                    "Prediction calculation is unavailable."));
            return;
        }
        addMessage(t("தேர்ந்தெடுத்த பலன் கணக்கிடப்படுகிறது…",
                "Calculating the selected prediction…"));
        loader.load(area.key, (value, error) -> {
            if (closed || value == null || error != null) {
                detailsHost.removeAllViews();
                body = detailsHost;
                addInlineHeading(area.label(english), false);
                addMessage(t("பலன் கணக்கிட முடியவில்லை: ",
                        "Could not calculate this prediction: ")
                        + (error == null ? "" : String.valueOf(error.getMessage())));
                return;
            }
            predictionCache.put(area.key, value);
            renderInlinePredictionResult(detailsHost, area.key, value);
        });
    }

    private void renderInlinePredictionResult(LinearLayout target, String areaId,
                                              JSONObject resultData) {
        body = target;
        target.removeAllViews();
        JSONObject report = resultData.optJSONObject(areaId);
        if (report == null) {
            renderValue(target, areaId, resultData, 0);
            return;
        }
        addKeyValue(target, report.optString("band"), t("பலன் வலிமை", "Support level"));
        JSONArray sections = report.optJSONArray("sections");
        for (int i = 0; sections != null && i < sections.length(); i++) {
            JSONObject section = sections.optJSONObject(i);
            if (section == null) continue;
            TextView title = label(section.optString("title"), 16, true);
            title.setTextColor(Color.parseColor("#8E1B2E"));
            LinearLayout.LayoutParams lp = matchWrap();
            lp.topMargin = NativeUi.dpValue(context, 10);
            target.addView(title, lp);
            JSONArray paragraphs = section.optJSONArray("paragraphs");
            for (int j = 0; paragraphs != null && j < paragraphs.length(); j++) {
                TextView paragraph = label(paragraphs.optString(j), 14, false);
                paragraph.setLineSpacing(NativeUi.dpValue(context, 3), 1.08f);
                target.addView(paragraph, matchWrap());
            }
        }
    }

    private void addInlineHeading(String value, boolean main) {
        TextView title = label(value, main ? 18 : 15, true);
        title.setTextColor(main ? NativeUi.BRIGHT_BOLD_GOLD : Color.parseColor("#8E1B2E"));
        LinearLayout.LayoutParams lp = matchWrap();
        lp.topMargin = NativeUi.dpValue(context, main ? 14 : 8);
        lp.bottomMargin = NativeUi.dpValue(context, 3);
        body.addView(title, lp);
    }

    private void setTitle(String ta,String en) { pageTitle.setText(t(ta,en)); }

    private void renderMainMenu() {
        setTitle("மேம்பட்ட பகுப்பாய்வு","Advanced Analysis");
        addIntro(t("முதன்மைத் தலைப்பைத் தேர்ந்தெடுக்கவும். அடுத்த திரையில் அதற்குரிய பகுதிகள் மட்டும் காட்டப்படும்.",
                "Select one main heading. Only its related headings appear on the next screen."));
        addSelector(new Item("I","I) ஜாதகப் பகுப்பாய்வு","I) Horoscope Analysis"),()->push(1,"I","",""));
        addSelector(new Item("II","II) தசா பகுப்பாய்வு","II) Dasa Analysis"),()->push(1,"II","",""));
        addSelector(new Item("III","III) தஜாக பகுப்பாய்வு","III) Tajaka Analysis"),()->push(1,"III","",""));
        addSelector(new Item("IV","IV) கோச்சாரப் பகுப்பாய்வு","IV) Transit Analysis"),()->push(1,"IV","",""));
        addSelector(new Item("V","V) பலன்கள்","V) Predictions"),()->push(1,"V","",""));
    }

    private void renderHeadingMenu(Page page) {
        String title=mainTitle(page.main);
        setTitle(title,title);
        addIntro(t("ஒரு பகுப்பாய்வுப் பகுதியைத் தேர்ந்தெடுக்கவும்.","Choose an analysis heading."));
        for(Item item:headings(page.main)) addSelector(item,()->push(2,page.main,item.key,""));
    }

    private void renderSubheadingMenu(Page page) {
        Item heading=find(headings(page.main),page.heading);
        String label=heading==null?page.heading:heading.label(english);
        setTitle(label,label);
        addIntro(t("தேவையான துணைப் பகுதியைத் தேர்ந்தெடுக்கவும். இங்கு ஒரே பட்டியல் மட்டுமே காட்டப்படுகிறது.",
                "Choose one subsection. Only this single list is shown."));
        for(Item item:subHeadings(page.main,page.heading)) {
            addSelector(item,()->{
                Page next=new Page(3,page.main,page.heading,item.key);
                history.add(next);
                renderPage();
            });
        }
    }

    private void renderDetailPage(Page page) {
        Item heading=find(headings(page.main),page.heading);
        Item detail=find(subHeadings(page.main,page.heading),page.detail);
        String h=heading==null?page.heading:heading.label(english);
        String d=detail==null?page.detail:detail.label(english);
        setTitle(d,d);
        if ("V".equals(page.main)) {
            showPrediction(page.detail);
            return;
        }
        Object value=resolve(page.main,page.heading,page.detail);
        if (value==null || value==JSONObject.NULL) {
            addMessage(t("இந்தத் துணைப் பகுதியின் கணக்கீட்டு தரவு கிடைக்கவில்லை. மூல கணக்கீட்டில் இல்லாத மதிப்பை ஊகித்து உருவாக்கவில்லை.",
                    "This subsection is not present in the calculation result. Missing source data is not fabricated."));
            return;
        }
        if ("I".equals(page.main)&&"vargas".equals(page.heading)) {
            renderVarga(value);
        } else if ("IV".equals(page.main)&&"kota".equals(page.heading)) {
            renderKota(asObject(value));
        } else if ("IV".equals(page.main)&&"sudarshana".equals(page.heading)) {
            renderSudarshana(asObject(value),page.detail);
        } else if ("IV".equals(page.main)&&"sarvatobhadra".equals(page.heading)) {
            renderSarvatobhadra(asObject(value));
        } else {
            renderValue(body,d,value,0);
        }
        addMethodNote(page.main,page.heading,value);
    }

    private void push(int level,String main,String heading,String detail) {
        history.add(new Page(level,main,heading,detail));
        renderPage();
    }

    private void addIntro(String value) {
        TextView v=label(value,13,false);
        v.setBackground(NativeUi.inputBackground(context));
        v.setPadding(NativeUi.dpValue(context,12),NativeUi.dpValue(context,10),
                NativeUi.dpValue(context,12),NativeUi.dpValue(context,10));
        LinearLayout.LayoutParams lp=matchWrap();
        lp.bottomMargin=NativeUi.dpValue(context,10);
        body.addView(v,lp);
    }

    private void addSelector(Item item,Runnable click) {
        LinearLayout box=new LinearLayout(context);
        box.setOrientation(LinearLayout.HORIZONTAL);
        box.setGravity(Gravity.CENTER_VERTICAL);
        box.setBackground(NativeUi.inputBackground(context));
        box.setPadding(NativeUi.dpValue(context,14),NativeUi.dpValue(context,12),
                NativeUi.dpValue(context,12),NativeUi.dpValue(context,12));
        box.setClickable(true);
        box.setFocusable(true);
        TextView name=label(item.label(english),15,true);
        box.addView(name,new LinearLayout.LayoutParams(0,ViewGroup.LayoutParams.WRAP_CONTENT,1f));
        TextView arrow=label("›",24,true);
        arrow.setTextColor(NativeUi.ACCENT);
        arrow.setGravity(Gravity.CENTER);
        box.addView(arrow,new LinearLayout.LayoutParams(
                NativeUi.dpValue(context,28),ViewGroup.LayoutParams.WRAP_CONTENT));
        box.setOnClickListener(v->click.run());
        LinearLayout.LayoutParams lp=matchWrap();
        lp.bottomMargin=NativeUi.dpValue(context,8);
        body.addView(box,lp);
    }

    private List<Item> headings(String main) {
        List<Item> out=new ArrayList<>();
        if("I".equals(main)) {
            add(out,"bhava","பாவ சிறப்பு அம்சங்கள்","Bhava Special Features");
            add(out,"ashtaka","அஷ்டகவர்க்கம்","Ashtakavarga");
            add(out,"special-lagna","சிறப்பு லக்னங்கள்","Special Lagnas");
            add(out,"relations","கிரக உறவுகள்","Planetary Relationships");
            add(out,"vargas","வர்க்கக் கட்டங்கள் (16)","Divisional Charts (16)");
            add(out,"avastha","அவஸ்தைகள்","Avasthas");
            add(out,"arudha","ஆருடம்","Arudha");
            add(out,"aspects","பார்வைகள்","Aspects");
            add(out,"argala","ஆர்கலா & விரோதார்கலா","Argala & Virodhargala");
            add(out,"upagraha","உபகிரகங்கள்","Upagrahas");
            add(out,"yoga","யோகங்கள்","Yogas");
            add(out,"strength","கிரக & பாவக பலங்கள்","Planetary & Bhava Strength");
            add(out,"longevity","ஆயுள் கணக்கீடு & தசா காலங்கள்","Longevity Calculations & Dasa Periods");
        } else if("II".equals(main)) {
            add(out,"ashtottari","அஷ்டோத்தரி தசா","Ashtottari Dasa");
            add(out,"narayana","நாராயண தசா","Narayana Dasa");
            add(out,"lagnaKendradi","லக்ன கேந்திராதி தசா","Lagna-Kendradi Dasa");
            add(out,"sudasa","சுத தசா","Suda Dasa");
            add(out,"drigdasa","திருக் தசா","Drik Dasa");
            add(out,"niryaanaShoola","நிர்யாண சூல தசா","Nirayana Shoola Dasa");
            add(out,"shoola","சூல தசா","Shoola Dasa");
            add(out,"kalachakra","கால சக்கர தசா","Kala Chakra Dasa");
        } else if("III".equals(main)) {
            add(out,"sahams","சஹம்கள்","Sahams");
            add(out,"tajaka","தஜாக வருடப் பகுப்பாய்வு","Tajaka Annual Analysis");
        } else if("IV".equals(main)) {
            add(out,"kota","கோட்டா சக்கரம்","Kota Chakra");
            add(out,"sudarshana","சுதர்சன சக்கரம்","Sudarshana Chakra");
            add(out,"sarvatobhadra","சர்வதோபத்ர சக்கரம்","Sarvatobhadra Chakra");
            add(out,"special-gochara","சனி / குரு கோச்சாரக் காலங்கள்","Saturn / Jupiter Transit Periods");
            add(out,"transit","கிரக கோச்சார நிலைகள்","Planetary Transit Positions");
        } else {
            add(out,"profession","தொழில் & வேலை","Profession & Employment");
            add(out,"economy","பொருளாதாரம் & சொத்து","Finance & Property");
            add(out,"marriage","திருமணம் & குடும்ப உறவுகள்","Marriage & Family Relationships");
            add(out,"education","கல்வி & திறமைகள்","Education & Skills");
            add(out,"health","உடல் & மனநிலை","Health & Mind");
            add(out,"life","பயணம் & பிற வாழ்க்கைத் துறைகள்","Travel & Other Life Areas");
        }
        return out;
    }

    private List<Item> subHeadings(String main,String heading) {
        List<Item> out=new ArrayList<>();
        if("V".equals(main)) {
            String[] ids=predictionIds(heading);
            for(String id:ids)add(out,id,predictionTa(id),predictionEn(id));
            return out;
        }
        if("I".equals(main)&&"ashtaka".equals(heading)) {
            add(out,"bhinna","பின்னாஷ்டகவர்க்கம்","Bhinna Ashtakavarga");
            add(out,"sarva","சர்வாஷ்டகவர்க்கம்","Sarvashtakavarga");
            add(out,"prastara","பிரஸ்தார அட்டவணைகள்","Prastara Tables");
            add(out,"kakshya","கக்ஷயா அட்டவணை","Kakshya Table");
            add(out,"sodhya","சோத்ய பிண்டம்","Shodhya Pinda");
        } else if("I".equals(main)&&"relations".equals(heading)) {
            add(out,"natural","இயற்கை உறவு","Natural Relationships");
            add(out,"temporary","தற்காலிக உறவு","Temporary Relationships");
            add(out,"compound","கூட்டு உறவு","Compound Relationships");
        } else if("I".equals(main)&&"vargas".equals(heading)) {
            for(int i=0;i<VARGAS.length;i++) {
                String[] n=VAR_NAMES[i].split(" / ",2);
                add(out,VARGAS[i],n[0],n.length>1?n[1]:n[0]);
            }
        } else if("I".equals(main)&&"avastha".equals(heading)) {
            add(out,"age","பால்யம், குமாரம், இளமை, முதுமை","Bala, Kumara, Yuva, Vriddha");
            add(out,"alert","விழிப்பு நிலை","Alertness");
            add(out,"mood","மனநிலை","Mental State");
            add(out,"activity","செயல் நிலை","Activity");
        } else if("I".equals(main)&&"arudha".equals(heading)) {
            add(out,"rasi-arudha","ராசி ஆருடங்கள்","Rasi Arudhas");
            add(out,"graha-arudha","கிரக ஆருடங்கள்","Graha Arudhas");
            add(out,"jaimini","ஜைமினி காரகாம்சம்","Jaimini Karakamsha");
        } else if("I".equals(main)&&"aspects".equals(heading)) {
            add(out,"graha-aspect","கிரக பார்வை","Graha Drishti");
            add(out,"rasi-aspect","ராசி பார்வை","Rasi Drishti");
        } else if("I".equals(main)&&"strength".equals(heading)) {
            add(out,"shadbala","ஷட்பலம்","Shadbala");
            add(out,"ishta","இஷ்ட / கஷ்ட பலம்","Ishta / Kashta Bala");
            add(out,"bhava","பாவ பலம்","Bhava Bala");
        } else if("I".equals(main)&&"longevity".equals(heading)) {
            add(out,"ayu","ஆயுர்தாயக் கணக்கீடு","Ayurdaya Calculations");
            add(out,"avayu","அஷ்டகவர்க்க ஆயுர்தாயம்","Ashtakavarga Ayurdaya");
            add(out,"jodhi","மூன்று ஜோடி ஆயுள் முறைகள்","Three Paired Longevity Methods");
            add(out,"rudra","ருத்ரன் / திரிசூல ராசிகள் / மகேஷ்வரன்","Rudra / Trisula Rasis / Maheshwara");
            add(out,"sodhya-time","சோத்ய பிண்ட நிகழ்வு காலங்கள்","Shodhya Pinda Event Periods");
        } else if("IV".equals(main)&&"sudarshana".equals(heading)) {
            add(out,"lagna","லக்ன சக்கரம்","Lagna Chakra");
            add(out,"moon","சந்திர சக்கரம்","Chandra Chakra");
            add(out,"sun","சூரிய சக்கரம்","Surya Chakra");
        } else {
            add(out,"all","முழு விவரங்கள்","Full Details");
        }
        return out;
    }

    private String[] predictionIds(String group) {
        switch(group) {
            case "profession": return new String[]{"career","jobchange","govjob","business","tech","medprof","politics","teaching","arts","skills"};
            case "economy": return new String[]{"finance","invest","expense","debt","agri","property","vehicle","inherit"};
            case "marriage": return new String[]{"marriage","spouse","love","children","family","parents","father","mother","siblings","friends"};
            case "education": return new String[]{"education","highered","exams"};
            case "health": return new String[]{"health","mind","personality","doshas"};
            default: return new String[]{"travel","foreign","status","fortune","spiritual","turning","legal","later"};
        }
    }

    private String predictionTa(String id) {
        String[] rows={"career:தொழில்","jobchange:வேலை மாற்றம்","govjob:அரசுப் பணி","business:வணிகம்","tech:தொழில்நுட்பம்","medprof:மருத்துவத் தொழில்","politics:அரசியல்","teaching:கற்பித்தல்","arts:கலை","skills:திறமை",
                "finance:பொருளாதாரம்","invest:முதலீடு","expense:செலவு","debt:கடன்","agri:விவசாயம்","property:சொத்து","vehicle:வாகனம்","inherit:வாரிசு",
                "marriage:திருமணம்","spouse:வாழ்க்கைத் துணை","love:காதல்","children:குழந்தைகள்","family:குடும்பம்","parents:பெற்றோர்","father:தந்தை","mother:தாய்","siblings:உடன்பிறப்புகள்","friends:நட்பு",
                "education:கல்வி","highered:உயர்கல்வி","exams:போட்டித் தேர்வு","health:உடல்நலம்","mind:மனநிலை","personality:ஆளுமை","doshas:தோஷங்கள்",
                "travel:பயணம்","foreign:வெளிநாடு","status:சமூக நிலை","fortune:பாக்கியம்","spiritual:ஆன்மிகம்","turning:வாழ்க்கைத் திருப்பம்","legal:சட்ட விவகாரம்","later:முதிர்வாழ்வு"};
        return mapped(rows,id,id);
    }

    private String predictionEn(String id) {
        String[] rows={"career:Career","jobchange:Job Change","govjob:Government Job","business:Business","tech:Technology","medprof:Medical Profession","politics:Politics","teaching:Teaching","arts:Arts","skills:Skills",
                "finance:Finance","invest:Investment","expense:Expenses","debt:Debt","agri:Agriculture","property:Property","vehicle:Vehicle","inherit:Inheritance",
                "marriage:Marriage","spouse:Spouse","love:Love","children:Children","family:Family","parents:Parents","father:Father","mother:Mother","siblings:Siblings","friends:Friends",
                "education:Education","highered:Higher Education","exams:Examinations","health:Health","mind:Mind","personality:Personality","doshas:Doshas",
                "travel:Travel","foreign:Foreign","status:Social Status","fortune:Fortune","spiritual:Spirituality","turning:Turning Points","legal:Legal Matters","later:Later Life"};
        return mapped(rows,id,id);
    }

    private String mapped(String[] values,String key,String fallback) {
        for(String row:values) {
            int colon=row.indexOf(':');
            if(colon>0&&row.substring(0,colon).equals(key))return row.substring(colon+1);
        }
        return fallback;
    }

    private void add(List<Item> items,String key,String ta,String en) { items.add(new Item(key,ta,en)); }
    private Item find(List<Item> items,String key) {
        for(Item i:items)if(i.key.equals(key))return i;
        return null;
    }

    private String mainTitle(String key) {
        switch(key) {
            case "I": return t("I) ஜாதகப் பகுப்பாய்வு","I) Horoscope Analysis");
            case "II": return t("II) தசா பகுப்பாய்வு","II) Dasa Analysis");
            case "III": return t("III) தஜாக பகுப்பாய்வு","III) Tajaka Analysis");
            case "IV": return t("IV) கோச்சாரப் பகுப்பாய்வு","IV) Transit Analysis");
            default: return t("V) பலன்கள்","V) Predictions");
        }
    }

    private Object resolve(String main,String heading,String detail) {
        JSONObject adv=result.optJSONObject("advanced");
        JSONObject chart=result.optJSONObject("chart");
        JSONObject phase=result.optJSONObject("phase4");
        if(adv==null)return null;
        JSONObject v5=adv.optJSONObject("v5"),phase1=v5==null?null:v5.optJSONObject("phase1");
        JSONObject phase2=adv.optJSONObject("phase2");
        if("I".equals(main)) {
            switch(heading) {
                case "bhava": return chart==null?null:chart.opt("bhavas");
                case "ashtaka":
                    JSONObject av=adv.optJSONObject("ashtakavarga");
                    if(av==null)return null;
                    if("bhinna".equals(detail))return av.opt("bhinna");
                    if("sarva".equals(detail))return av.opt("sarva");
                    if("prastara".equals(detail))return extractPrastara(av.optJSONArray("bhinna"));
                    if("kakshya".equals(detail))return av.opt("kakshya");
                    return v5==null?null:v5.opt("sodhyaPinda");
                case "special-lagna": return phase1==null?null:phase1.opt("specialLagnas");
                case "relations": return relationRows(adv.optJSONObject("planetRelations"),detail);
                case "vargas": return findVarga(adv.optJSONArray("vargas"),detail);
                case "avastha":
                    if("age".equals(detail))return adv.optJSONArray("avastha");
                    JSONObject a=adv.optJSONObject("avastha154");
                    if(a==null)return null;
                    if("alert".equals(detail))return a.opt("alertness");
                    if("mood".equals(detail))return moodRows(a.optJSONArray("alertness"));
                    return a.opt("activity");
                case "arudha":
                    if("rasi-arudha".equals(detail))return phase1==null?null:phase1.opt("arudhas");
                    if("graha-arudha".equals(detail))return phase1==null?null:phase1.opt("grahaArudhas");
                    return v5==null?null:v5.opt("jaimini");
                case "aspects":
                    if("graha-aspect".equals(detail))return phase1==null?null:phase1.opt("grahaDrishti");
                    return phase1==null?null:phase1.opt("rasiDrishti");
                case "argala": return phase1==null?null:phase1.opt("argala");
                case "upagraha": return v5==null?null:v5.opt("upagrahas");
                case "yoga": return phase2==null?null:phase2.opt("yogas");
                case "strength":
                    if("shadbala".equals(detail))return chart==null?null:chart.opt("planets");
                    if("ishta".equals(detail))return ishtaKashtaRows(chart);
                    return chart==null?null:chart.opt("bhavaBala");
                case "longevity": return longevityData(phase,v5,detail);
            }
        }
        if("II".equals(main))return phase==null?null:phase.opt(detail);
        if("III".equals(main)) {
            if("sahams".equals(heading))return v5==null?null:v5.opt("sahams");
            return adv.opt("tajaka");
        }
        if("IV".equals(main)) {
            if("kota".equals(heading))return adv.opt("kota");
            if("sudarshana".equals(heading))return adv.opt("sudarshana");
            if("sarvatobhadra".equals(heading))return adv.opt("sarvatobhadra");
            if("special-gochara".equals(heading))return gochara;
            return result.opt("transit");
        }
        return null;
    }

    private Object longevityData(JSONObject phase,JSONObject v5,String detail) {
        JSONObject pvr=phase==null?null:phase.optJSONObject("pvrResearch");
        JSONObject longevity=pvr==null?null:pvr.optJSONObject("longevity");
        if("ayu".equals(detail)) {
            JSONObject out=new JSONObject();
            if(pvr!=null) {
                safePut(out,"source",pvr.opt("source"));
                safePut(out,"threePairedMethodEvidence",longevity==null?null:longevity.opt("pairs"));
                safePut(out,"eighthLordMethod",longevity==null?null:longevity.opt("eighthLordMethod"));
                safePut(out,"researchCaution",longevity==null?null:longevity.opt("caution"));
            }
            return out;
        }
        if("avayu".equals(detail)) {
            // B.V. Raman's Ashtakavarga Ayurdaya appendix is explicitly marked
            // research-only / customerDisplayAllowed=false in its source module.
            // Do not expose an uncertified lifespan estimate in this customer APK.
            JSONObject out=new JSONObject();
            try {
                out.put("status",english?"Not enabled for customer-facing output":"வாடிக்கையாளர் அறிக்கையில் காட்ட அனுமதிக்கப்படவில்லை");
                out.put("reason",english
                        ?"The existing B.V. Raman module labels this calculation research-only and customerDisplayAllowed=false."
                        :"ஏற்கனவே உள்ள B.V. Raman கணக்கீட்டு மூலத்தில் இது ஆய்வு பயன்பாடு மட்டுமே; வாடிக்கையாளர் அறிக்கைக்கான அனுமதி இல்லை என்று குறிக்கப்பட்டுள்ளது.");
            } catch(JSONException ignored) {}
            return out;
        }
        if("jodhi".equals(detail)) {
            JSONObject out=new JSONObject();
            if(longevity!=null) {
                safePut(out,"threePairedMethods",longevity.opt("pairs"));
                safePut(out,"eighthLordMethod",longevity.opt("eighthLordMethod"));
                safePut(out,"selectionRule",longevity.opt("selectionRule"));
            }
            return out;
        }
        if("rudra".equals(detail)) {
            JSONObject out=new JSONObject();
            if(longevity!=null)safePut(out,"rudraTrisulaMaheshwara",longevity.opt("specialIndicators"));
            if(longevity!=null)safePut(out,"dasaWindows",dasaWindows(longevity.optJSONObject("dasaTiming")));
            if(phase!=null)safePut(out,"niryaanaShoolaDasa",phase.opt("niryaanaShoola"));
            return out;
        }
        JSONObject out=new JSONObject();
        if(v5!=null)safePut(out,"sodhyaPinda",v5.opt("sodhyaPinda"));
        if(pvr!=null)safePut(out,"eventTiming",pvr.opt("sodhyaPindaEventTiming"));
        return out;
    }

    private JSONObject dasaWindows(JSONObject timing) {
        JSONObject out=new JSONObject();
        if(timing==null)return out;
        JSONObject niryaana=timing.optJSONObject("niryaanaShoola");
        JSONObject shoola=timing.optJSONObject("shoola");
        if(niryaana!=null)safePut(out,"niryaanaShoolaPeriods",niryaana.opt("periods"));
        if(shoola!=null)safePut(out,"shoolaPeriods",shoola.opt("periods"));
        // Deliberately omit combined longevity category, age-band labels and lifespan values.
        return out;
    }

    private void safePut(JSONObject target,String key,Object value) {
        try { if(value!=null&&value!=JSONObject.NULL)target.put(key,value); }
        catch(JSONException ignored) {}
    }

    private Object ishtaKashtaRows(JSONObject chart) {
        JSONArray source=chart==null?null:chart.optJSONArray("planets"),rows=new JSONArray();
        for(int i=0;source!=null&&i<source.length();i++) {
            JSONObject p=source.optJSONObject(i);
            if(p==null)continue;
            JSONObject row=new JSONObject();
            try {
                row.put(english?"Planet":"கிரகம்",HoroscopeText.word(p.optString("name"),english));
                row.put(english?"Ishta / Kashta":"இஷ்ட / கஷ்ட",p.opt("ishtaKashta"));
                row.put(english?"Ishta Kashta Bala":"இஷ்ட கஷ்ட பலம்",p.opt("ikBala"));
                rows.put(row);
            } catch(JSONException ignored) {}
        }
        return rows;
    }

    private JSONArray moodRows(JSONArray source) {
        JSONArray rows=new JSONArray();
        for(int i=0;source!=null&&i<source.length();i++) {
            JSONObject p=source.optJSONObject(i);
            if(p==null)continue;
            JSONObject row=new JSONObject();
            try {
                row.put(english?"Planet":"கிரகம்",p.opt("planet"));
                row.put(english?"Mental State":"மனநிலை",p.opt("moodState"));
                rows.put(row);
            } catch(JSONException ignored) {}
        }
        return rows;
    }

    private JSONArray extractPrastara(JSONArray rows) {
        JSONArray out=new JSONArray();
        for(int i=0;rows!=null&&i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);
            if(row==null)continue;
            try { out.put(new JSONObject().put(english?"Planet":"கிரகம்",row.opt("planet"))
                    .put(english?"Prastara":"பிரஸ்தாரம்",row.opt("prastara"))); }
            catch(JSONException ignored) {}
        }
        return out;
    }

    private Object relationRows(JSONObject relations,String type) {
        if(relations==null)return null;
        JSONArray rows=relations.optJSONArray("rows"),filtered=new JSONArray();
        for(int i=0;rows!=null&&i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);
            if(row==null)continue;
            JSONObject x=new JSONObject();
            try {
                x.put(english?"From":"கிரகம்",row.opt("from"));
                x.put(english?"To":"உறவு கிரகம்",row.opt("to"));
                if("natural".equals(type))x.put(english?"Natural":"இயற்கை உறவு",row.opt("natural"));
                else if("temporary".equals(type))x.put(english?"Temporary":"தற்காலிக உறவு",row.opt("temporary"));
                else x.put(english?"Compound":"கூட்டு உறவு",row.opt("compound"));
                x.put(english?"House distance":"ராசி இடைவெளி",row.opt("houseFrom"));
                filtered.put(x);
            } catch(JSONException ignored) {}
        }
        return filtered;
    }

    private JSONObject findVarga(JSONArray all,String division) {
        for(int i=0;all!=null&&i<all.length();i++) {
            JSONObject row=all.optJSONObject(i);
            if(row!=null&&division.equals(row.optString("division")))return row;
        }
        return null;
    }

    private void showPrediction(String areaId) {
        JSONObject cached=predictionCache.get(areaId);
        if(cached!=null) { renderPrediction(areaId,cached); return; }
        if(loader==null) { addMessage(t("பலன் கணக்கீட்டு இணைப்பு கிடைக்கவில்லை.","Prediction calculation is unavailable.")); return; }
        status.setText(t("தேர்ந்தெடுத்த பலன் கணக்கிடப்படுகிறது...","Calculating selected prediction..."));
        loader.load(areaId,(value,error)->{
            if(closed||history.isEmpty()||history.get(history.size()-1).level!=3)return;
            status.setText("");
            if(error!=null||value==null) {
                addMessage(t("பலன் கணக்கிட முடியவில்லை: ","Could not calculate prediction: ")+(error==null?"":String.valueOf(error.getMessage())));
                return;
            }
            predictionCache.put(areaId,value);
            renderPrediction(areaId,value);
        });
    }

    private void renderPrediction(String areaId,JSONObject result) {
        body.removeAllViews();
        JSONObject report=result.optJSONObject(areaId);
        if(report==null) {
            renderValue(body,areaId,result,0);
            return;
        }
        addKeyValue(body,report.optString("band"),t("பலன் வலிமை","Support level"));
        JSONArray sections=report.optJSONArray("sections");
        for(int i=0;sections!=null&&i<sections.length();i++) {
            JSONObject section=sections.optJSONObject(i);
            if(section==null)continue;
            TextView title=label(section.optString("title"),16,true);
            title.setTextColor(Color.parseColor("#8E1B2E"));
            LinearLayout.LayoutParams lp=matchWrap();lp.topMargin=NativeUi.dpValue(context,10);
            body.addView(title,lp);
            JSONArray paragraphs=section.optJSONArray("paragraphs");
            for(int j=0;paragraphs!=null&&j<paragraphs.length();j++) {
                TextView p=label(paragraphs.optString(j),14,false);
                p.setLineSpacing(NativeUi.dpValue(context,3),1.08f);
                body.addView(p,matchWrap());
            }
        }
        bodyScroll.post(()->bodyScroll.scrollTo(0,0));
    }

    private void renderVarga(Object value) {
        JSONObject varga=asObject(value);
        if(varga==null)return;
        JSONArray planets=varga.optJSONArray("planets");
        double lagnaLon=varga.optDouble("lagnaLongitude",Double.NaN);
        String lagnaRasi=varga.optString("lagnaRasi","");
        int lagnaSign=HoroscopeText.rasiIndex(lagnaRasi);
        if(lagnaSign>=0&&planets!=null) {
            @SuppressWarnings("unchecked") List<String>[] signs=new List[12];
            for(int i=0;i<12;i++)signs[i]=new ArrayList<>();
            signs[lagnaSign].add(HoroscopeText.planetShort("லக்னம்",english));
            for(int i=0;i<planets.length();i++) {
                JSONObject p=planets.optJSONObject(i);
                if(p==null)continue;
                int sign=HoroscopeText.rasiIndex(p.optString("rasi"));
                if(sign>=0)signs[sign].add(HoroscopeText.planetShort(p.optString("planet"),english));
            }
            TextView caption=label(varga.optString("division")+" • "+varga.optString("name"),16,true);
            body.addView(caption,matchWrap());
            HoroscopeChartView chart=new HoroscopeChartView(context);
            chart.setChart(chartStyle,lagnaSign,varga.optString("division"),english,signs);
            body.addView(chart,new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        } else {
            addMessage(t("தேர்ந்தெடுத்த வர்க்கத்தின் லக்னக் கணக்கீட்டு விவரம் இல்லை; உள்ள கிரக அட்டவணை மட்டும் காட்டப்படுகிறது.",
                    "The divisional Ascendant is unavailable; showing only its calculated planetary table."));
        }
        renderArray(body,planets,0);
    }

    private void renderKota(JSONObject kota) {
        if(kota==null)return;
        addKeyValue(body,kota.optString("janmaNakshatra")+" • Pada "+kota.optString("janmaNakshatraPada"),
                t("ஜன்ம நட்சத்திரம்","Birth Nakshatra"));
        addKeyValue(body,kota.optString("kotaSwami"),t("கோட்டா ஸ்வாமி","Kota Swami"));
        addKeyValue(body,kota.optString("kotaPala"),t("கோட்டா பாலா","Kota Paala"));
        addKeyValue(body,kota.optString("entryPath"),t("உள் நுழைவு திசை","Entry Path"));
        addKeyValue(body,kota.optString("exitPath"),t("வெளியேறும் திசை","Exit Path"));

        JSONArray stars=kota.optJSONArray("nakshatras");
        JSONArray planets=kota.optJSONArray("planets");
        Map<Integer,JSONObject> starByNumber=new HashMap<>();
        Map<Integer,List<String>> planetsByNumber=new HashMap<>();
        for(int i=0;stars!=null&&i<stars.length();i++) {
            JSONObject star=stars.optJSONObject(i);
            if(star!=null)starByNumber.put(star.optInt("relative"),star);
        }
        for(int i=0;planets!=null&&i<planets.length();i++) {
            JSONObject p=planets.optJSONObject(i);
            if(p==null||p.isNull("relativeNakshatra"))continue;
            int relative=p.optInt("relativeNakshatra");
            if(relative<1||relative>28)continue;
            List<String> names=planetsByNumber.get(relative);
            if(names==null){names=new ArrayList<>();planetsByNumber.put(relative,names);}
            names.add(HoroscopeText.planetShort(p.optString("planet"),english));
        }

        TextView title=label(t("கோட்டா சக்கரம் – 28 நட்சத்திர மண்டலம்","Kota Chakra – 28 Nakshatra Ring"),15,true);
        body.addView(title,matchWrap());
        List<int[]> positions=new ArrayList<>();
        for(int c=0;c<8;c++)positions.add(new int[]{0,c});
        for(int r=1;r<7;r++)positions.add(new int[]{r,7});
        for(int c=7;c>=0;c--)positions.add(new int[]{7,c});
        for(int r=6;r>=1;r--)positions.add(new int[]{r,0});
        Map<String,Integer> relativeAt=new HashMap<>();
        for(int i=0;i<positions.size();i++)relativeAt.put(positions.get(i)[0]+":"+positions.get(i)[1],i+1);
        HorizontalScrollView horizontal=new HorizontalScrollView(context);
        TableLayout grid=new TableLayout(context);
        for(int r=0;r<8;r++) {
            TableRow row=new TableRow(context);
            for(int c=0;c<8;c++) {
                Integer relative=relativeAt.get(r+":"+c);
                String value="";
                if(relative!=null) {
                    JSONObject star=starByNumber.get(relative);
                    if(star!=null) {
                        value=relative+"\n"+star.optString("nakshatra")+"\n"+star.optString("zone");
                        if(star.optBoolean("isJanma"))value+=" ★";
                    }
                    List<String> occupants=planetsByNumber.get(relative);
                    if(occupants!=null&&!occupants.isEmpty())value+="\n"+android.text.TextUtils.join(" ",occupants);
                } else if(r>=3&&r<=4&&c>=3&&c<=4) {
                    value=t("கோட்டா","Kota");
                }
                TextView cell=NativeUi.tableCell(context,value,true);
                cell.setTextSize(9);
                cell.setGravity(Gravity.CENTER);
                cell.setMinWidth(NativeUi.dpValue(context,52));
                cell.setMinHeight(NativeUi.dpValue(context,50));
                row.addView(cell);
            }
            grid.addView(row);
        }
        horizontal.addView(grid);
        body.addView(horizontal,matchWrap());
        addMessage(t("வெளிப்புற 28 இடங்களில் ஜன்ம நட்சத்திரத்திலிருந்து கணக்கிடப்பட்ட தொடர்பு வரிசை காட்டப்படுகிறது; கிரகங்கள் அவை உள்ள நட்சத்திர இடத்தில் குறிக்கப்படுகின்றன.",
                "The 28 outer positions follow the calculated relative Nakshatra order from the Janma star; planets are marked at their occupied Nakshatra."));
        TextView detail=label(t("நட்சத்திர மண்டல அட்டவணை","Nakshatra Zone Table"),15,true);
        body.addView(detail,matchWrap());
        renderArray(body,stars,0);
        TextView placements=label(t("கிரக இருப்பிடங்கள்","Planet Placements"),15,true);
        body.addView(placements,matchWrap());
        renderArray(body,planets,0);
    }

    private void renderSudarshana(JSONObject source,String detail) {
        JSONArray rings=source==null?null:source.optJSONArray("rings");
        String wanted="lagna".equals(detail)?"Lagna Chakra":"moon".equals(detail)?"Chandra Chakra":"Surya Chakra";
        JSONObject selected=null;
        for(int i=0;rings!=null&&i<rings.length();i++) {
            JSONObject r=rings.optJSONObject(i);
            if(r!=null&&wanted.equals(r.optString("name")))selected=r;
        }
        if(selected==null) { addMessage(t("தேர்ந்தெடுத்த சுதர்சனச் சக்கரத் தரவு கிடைக்கவில்லை.","Selected Sudarshana ring is unavailable.")); return; }
        addKeyValue(body,selected.optString("center"),t("மைய ராசி","Reference Sign"));
        JSONArray houses=selected.optJSONArray("houses");
        @SuppressWarnings("unchecked") List<String>[] signs=new List[12];
        for(int i=0;i<12;i++)signs[i]=new ArrayList<>();
        int base=HoroscopeText.rasiIndex(selected.optString("center"));
        for(int i=0;houses!=null&&i<houses.length();i++) {
            JSONObject h=houses.optJSONObject(i);if(h==null)continue;
            int sign=HoroscopeText.rasiIndex(h.optString("rasi"));
            JSONArray occupants=h.optJSONArray("planets");
            if(sign<0)continue;
            for(int j=0;occupants!=null&&j<occupants.length();j++)
                signs[sign].add(HoroscopeText.planetShort(occupants.optString(j),english));
        }
        if(base>=0) {
            TextView title=label(t("சுதர்சன ராசிக் கட்டம்","Sudarshana Rasi Chart"),15,true);
            body.addView(title,matchWrap());
            HoroscopeChartView view=new HoroscopeChartView(context);
            view.setChart(chartStyle,base,t("சுதர்சனம்","Sudarshana"),english,signs);
            body.addView(view,new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT));
        }
        TextView detailTitle=label(t("12 பாவ நிலைகள்","12 House Positions"),15,true);
        body.addView(detailTitle,matchWrap());
        renderArray(body,houses,0);
    }

    private void renderSarvatobhadra(JSONObject source) {
        JSONArray grid=source==null?null:source.optJSONArray("grid");
        if(grid==null) { addMessage(t("சர்வதோபத்ர கட்டம் கிடைக்கவில்லை.","Sarvatobhadra grid is unavailable.")); return; }
        HorizontalScrollView horizontal=new HorizontalScrollView(context);
        TableLayout table=new TableLayout(context);
        for(int r=0;r<grid.length();r++) {
            JSONArray row=grid.optJSONArray(r);
            if(row==null)continue;
            TableRow tr=new TableRow(context);
            for(int c=0;c<row.length();c++) {
                JSONObject cell=row.optJSONObject(c);
                String text=cell==null?"":cell.optString("label","");
                JSONArray names=cell==null?null:cell.optJSONArray("planets");
                if(names!=null&&names.length()>0) {
                    for(int k=0;k<names.length();k++)text+="\n"+names.optString(k);
                }
                TextView tv=NativeUi.tableCell(context,text,true);
                tv.setTextSize(9);
                tv.setMinWidth(NativeUi.dpValue(context,46));
                tr.addView(tv);
            }
            table.addView(tr);
        }
        horizontal.addView(table);
        body.addView(horizontal,matchWrap());
        renderArray(body,source.optJSONArray("planetMarks"),0);
    }

    private void renderValue(LinearLayout target,String title,Object value,int depth) {
        if(value==null||value==JSONObject.NULL) { addMessage(t("தரவு இல்லை","No data available")); return; }
        if(value instanceof JSONArray) { renderArray(target,(JSONArray)value,depth); return; }
        if(value instanceof JSONObject) {
            JSONObject obj=(JSONObject)value;
            if(depth>2) { addMessage(obj.toString()); return; }
            Iterator<String> keys=obj.keys();
            while(keys.hasNext()) {
                String key=keys.next();
                Object item=obj.opt(key);
                if(item==null||item==JSONObject.NULL)continue;
                if(item instanceof JSONObject) {
                    TextView heading=label(key,15,true);
                    heading.setTextColor(Color.parseColor("#8E1B2E"));
                    target.addView(heading,matchWrap());
                    renderValue(target,key,item,depth+1);
                } else if(item instanceof JSONArray) {
                    TextView heading=label(key,15,true);
                    heading.setTextColor(Color.parseColor("#8E1B2E"));
                    target.addView(heading,matchWrap());
                    renderArray(target,(JSONArray)item,depth+1);
                } else {
                    addKeyValue(target,String.valueOf(item),key);
                }
            }
            return;
        }
        addKeyValue(target,String.valueOf(value),title);
    }

    private void renderArray(LinearLayout target,JSONArray rows,int depth) {
        if(rows==null||rows.length()==0) { addMessage(t("அட்டவணைத் தரவு இல்லை","No table rows available")); return; }
        JSONObject first=null;
        for(int i=0;i<rows.length();i++)if(rows.optJSONObject(i)!=null){first=rows.optJSONObject(i);break;}
        if(first==null) {
            for(int i=0;i<rows.length();i++)addKeyValue(target,String.valueOf(rows.opt(i)),String.valueOf(i+1));
            return;
        }
        List<String> keys=new ArrayList<>();
        Iterator<String> it=first.keys();while(it.hasNext())keys.add(it.next());
        if(keys.isEmpty()) { addMessage(rows.toString()); return; }
        HorizontalScrollView horizontal=new HorizontalScrollView(context);
        TableLayout table=new TableLayout(context);
        TableRow header=new TableRow(context);
        for(String key:keys)header.addView(NativeUi.tableCell(context,key,true));
        table.addView(header);
        for(int i=0;i<rows.length();i++) {
            JSONObject row=rows.optJSONObject(i);if(row==null)continue;
            TableRow tr=new TableRow(context);
            for(String key:keys) {
                Object v=row.opt(key);
                String value=display(v,depth);
                TextView cell=NativeUi.tableCell(context,value,false);
                if(depth>0)cell.setTextSize(12);
                tr.addView(cell);
            }
            table.addView(tr);
        }
        horizontal.addView(table);
        target.addView(horizontal,matchWrap());
    }

    private String display(Object value,int depth) {
        if(value==null||value==JSONObject.NULL)return "—";
        if(value instanceof JSONObject) {
            JSONObject o=(JSONObject)value;
            if(depth>=2)return "{…}";
            StringBuilder b=new StringBuilder();
            Iterator<String> keys=o.keys();
            while(keys.hasNext()) {String k=keys.next();if(b.length()>0)b.append(" · ");b.append(k).append(": ").append(display(o.opt(k),depth+1));}
            return b.toString();
        }
        if(value instanceof JSONArray) {
            JSONArray a=(JSONArray)value;
            StringBuilder b=new StringBuilder();
            for(int i=0;i<a.length();i++) {if(i>0)b.append(" · ");b.append(display(a.opt(i),depth+1));if(b.length()>180){b.append(" …");break;}}
            return b.toString();
        }
        return String.valueOf(value);
    }

    private JSONObject asObject(Object value) { return value instanceof JSONObject?(JSONObject)value:null; }

    private void addMethodNote(String main,String heading,Object value) {
        if(value==null)return;
        if("III".equals(main)&&"tajaka".equals(heading)) {
            addMessage(t("வருட ஜாதகக் கணக்கீட்டில் கிடைத்த சஹம்கள், கிரக நிலைகள், பார்வைகள் மற்றும் தொடர்புடைய முடிவுகள் மட்டும் காட்டப்படும்.",
                    "Only the calculated annual chart, Sahams, planetary positions, aspects and related Tajaka results are shown."));
        }
        if("IV".equals(main)) {
            addMessage(t("இது ஏற்கனவே உள்ள கோச்சாரக் கணக்கீட்டின் native வடிவம். பரிகார நடவடிக்கைகளும் தினசரி மந்திரங்களும் இங்கு சேர்க்கப்படவில்லை.",
                    "This is the native presentation of existing transit calculations. Remedies and daily mantras are intentionally excluded."));
        }
    }

    private void addMessage(String value) {
        TextView v=label(value,13,false);
        v.setBackground(NativeUi.inputBackground(context));
        v.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,9),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,9));
        LinearLayout.LayoutParams lp=matchWrap();
        lp.topMargin=NativeUi.dpValue(context,8);
        body.addView(v,lp);
    }

    private void addKeyValue(LinearLayout target,String value,String title) {
        LinearLayout row=new LinearLayout(context);
        row.setOrientation(LinearLayout.VERTICAL);
        row.setBackground(NativeUi.inputBackground(context));
        row.setPadding(NativeUi.dpValue(context,10),NativeUi.dpValue(context,8),
                NativeUi.dpValue(context,10),NativeUi.dpValue(context,8));
        TextView key=label(title,12,true);
        key.setTextColor(NativeUi.BRIGHT_BOLD_GOLD);
        TextView text=label(value,14,false);
        text.setTextIsSelectable(true);
        row.addView(key,matchWrap());
        row.addView(text,matchWrap());
        LinearLayout.LayoutParams lp=matchWrap();
        lp.bottomMargin=NativeUi.dpValue(context,6);
        target.addView(row,lp);
    }

    private TextView label(String text,int size,boolean bold) {
        TextView v=new TextView(context);
        v.setText(text==null?"":text);
        v.setTextSize(size);
        v.setTextColor(NativeUi.INK);
        if(bold)v.setTypeface(Typeface.create("serif",Typeface.BOLD));
        v.setPadding(0,NativeUi.dpValue(context,5),0,NativeUi.dpValue(context,5));
        return v;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT);
    }
}