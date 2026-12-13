package in.smvastroservices.customer;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public final class NativeUi {
    public static final int INK = Color.rgb(67, 28, 45);
    public static final int MUTED = Color.rgb(126, 91, 108);
    public static final int ACCENT = Color.rgb(183, 47, 88);
    private static final String FONT = "sans-serif-light";
    private static final int PAGE_BG = Color.parseColor("#FFF7F9");
    private static final int HEADER_START = Color.parseColor("#841A3D");
    private static final int BUTTON_START = Color.parseColor("#D3A13B");
    private static final int BUTTON_RADIUS_DP = 15;
    private static final int CARD_RADIUS_DP = 16;
    private NativeUi() {}
    public static void stylePage(LinearLayout page) { page.setBackgroundColor(PAGE_BG); page.setPadding(dp(page,18),dp(page,18),dp(page,18),dp(page,30)); }
    public static void addHeader(LinearLayout page, Context context, String title, String subtitle) {
        LinearLayout header=new LinearLayout(context);header.setOrientation(LinearLayout.VERTICAL);header.setPadding(dp(header,20),dp(header,22),dp(header,20),dp(header,22));
        GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.TL_BR,new int[]{HEADER_START,Color.rgb(198,54,111)});bg.setCornerRadius(dp(header,22));header.setBackground(bg);
        TextView brand=new TextView(context);brand.setText("●  SMV CUSTOMER");brand.setTextColor(Color.rgb(255,218,120));brand.setTextSize(12);brand.setTypeface(Typeface.DEFAULT,Typeface.BOLD);header.addView(brand);
        TextView heading=new TextView(context);heading.setText(title);heading.setTextColor(Color.WHITE);heading.setTextSize(25);heading.setTypeface(Typeface.DEFAULT,Typeface.BOLD);heading.setPadding(0,dp(header,8),0,dp(header,5));header.addView(heading);
        TextView detail=new TextView(context);detail.setText(subtitle);detail.setTextColor(Color.rgb(255,242,247));detail.setTextSize(13);header.addView(detail);
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT);lp.bottomMargin=dp(page,16);page.addView(header,lp);
    }
    public static void styleLabel(TextView view){view.setTextColor(INK);view.setTextSize(13);view.setTypeface(Typeface.DEFAULT,Typeface.BOLD);view.setPadding(0,dp(view,9),0,dp(view,3));}
    public static void styleField(EditText field){field.setTextColor(INK);field.setHintTextColor(Color.rgb(148,148,148));field.setTextSize(15);field.setPadding(dp(field,14),dp(field,11),dp(field,14),dp(field,11));field.setBackground(inputBackground(field.getContext()));field.setSingleLine(true);field.setMinHeight(dp(field,48));}
    public static GradientDrawable inputBackground(Context context){GradientDrawable d=new GradientDrawable();d.setColor(Color.WHITE);d.setCornerRadius(dp(context,13));d.setStroke(dp(context,1),Color.rgb(235,185,204));return d;}
    public static void styleButton(Button button){button.setAllCaps(false);button.setTextColor(Color.rgb(75,28,48));button.setTextSize(15);button.setTypeface(Typeface.DEFAULT,Typeface.BOLD);button.setMinHeight(dp(button,51));button.setPadding(dp(button,16),dp(button,10),dp(button,16),dp(button,10));GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,new int[]{BUTTON_START,Color.rgb(247,218,135)});bg.setCornerRadius(dp(button,BUTTON_RADIUS_DP));button.setBackground(bg);button.setElevation(dp(button,2));}
    public static void styleStatus(TextView view){view.setTextColor(Color.rgb(133,35,76));view.setTextSize(13);view.setTypeface(Typeface.DEFAULT,Typeface.BOLD);view.setPadding(dp(view,13),dp(view,11),dp(view,13),dp(view,11));view.setBackground(surface(view,Color.rgb(253,231,239),Color.rgb(237,175,197),12));}
    public static void styleOutput(TextView view){view.setTextColor(INK);view.setTextSize(15);view.setLineSpacing(dp(view,3),1.05f);view.setPadding(dp(view,16),dp(view,16),dp(view,16),dp(view,18));view.setBackground(surface(view,Color.WHITE,Color.rgb(242,213,224),CARD_RADIUS_DP));}
    public static void styleCard(TextView view){view.setTextColor(INK);view.setTextSize(15);view.setPadding(dp(view,16),dp(view,15),dp(view,16),dp(view,15));view.setBackground(surface(view,Color.WHITE,Color.rgb(235,185,204),16));}
    public static void addGap(LinearLayout page,Context context,int heightDp){View gap=new View(context);page.addView(gap,new LinearLayout.LayoutParams(1,dp(gap,heightDp)));}
    private static GradientDrawable surface(View view,int fill,int stroke,int radius){GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(view,radius));d.setStroke(dp(view,1),stroke);return d;}
    public static int surfaceColor(){return Color.WHITE;}
    public static int radiusDp(){return 16;}
    private static int dp(View view,float value){return Math.round(value*view.getResources().getDisplayMetrics().density);}
    private static int dp(Context context,float value){return Math.round(value*context.getResources().getDisplayMetrics().density);}
}
