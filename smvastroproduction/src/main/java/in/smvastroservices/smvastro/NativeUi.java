package in.smvastroservices.smvastro;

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
    public static final int INK = Color.rgb(24, 38, 67);
    public static final int MUTED = Color.rgb(108, 111, 121);
    public static final int ACCENT = Color.rgb(181, 139, 55);
    private NativeUi() {}
    public static void stylePage(LinearLayout page) { page.setBackgroundColor(Color.rgb(249,246,237)); page.setPadding(dp(page,18),dp(page,18),dp(page,18),dp(page,30)); }
    public static void addHeader(LinearLayout page, Context context, String title, String subtitle) {
        // Keep the SMV ASTRO brand, Dashboard title and subtitle on the same center axis.
        LinearLayout header = new LinearLayout(context);
        header.setOrientation(LinearLayout.VERTICAL);
        header.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        header.setPadding(dp(header, 20), dp(header, 22), dp(header, 20), dp(header, 22));

        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.TL_BR,
                new int[]{Color.rgb(15, 27, 51), Color.rgb(35, 52, 78)});
        bg.setCornerRadius(dp(header, 22));
        header.setBackground(bg);

        LinearLayout.LayoutParams centeredText = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);

        TextView brand = new TextView(context);
        brand.setText("SRI MADURAI VEERAIAH ASTRO");
        brand.setTextColor(Color.rgb(220, 190, 125));
        brand.setTextSize(12);
        brand.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        brand.setGravity(android.view.Gravity.CENTER);
        header.addView(brand, centeredText);

        TextView heading = new TextView(context);
        heading.setText(title);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(25);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        heading.setGravity(android.view.Gravity.CENTER);
        heading.setPadding(0, dp(header, 8), 0, dp(header, 5));
        header.addView(heading, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView detail = new TextView(context);
        detail.setText(subtitle);
        detail.setTextColor(Color.rgb(238, 232, 217));
        detail.setTextSize(13);
        detail.setGravity(android.view.Gravity.CENTER);
        header.addView(detail, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.bottomMargin = dp(page, 16);
        page.addView(header, lp);
    }
    public static void styleLabel(TextView view){view.setTextColor(INK);view.setTextSize(13);view.setTypeface(Typeface.DEFAULT,Typeface.BOLD);view.setPadding(0,dp(view,9),0,dp(view,3));}
    public static void styleField(EditText field){field.setTextColor(INK);field.setHintTextColor(Color.rgb(148,148,148));field.setTextSize(15);field.setPadding(dp(field,14),dp(field,11),dp(field,14),dp(field,11));field.setBackground(inputBackground(field.getContext()));field.setSingleLine(true);field.setMinHeight(dp(field,48));}
    public static GradientDrawable inputBackground(Context context){GradientDrawable d=new GradientDrawable();d.setColor(Color.WHITE);d.setCornerRadius(dp(context,13));d.setStroke(dp(context,1),Color.rgb(221,213,194));return d;}
    public static void styleButton(Button button){button.setAllCaps(false);button.setTextColor(Color.rgb(25,31,43));button.setTextSize(14);button.setTypeface(Typeface.DEFAULT,Typeface.BOLD);button.setMinHeight(dp(button,44));button.setPadding(dp(button,14),dp(button,7),dp(button,14),dp(button,7));GradientDrawable bg=new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT,new int[]{Color.rgb(207,171,98),Color.rgb(231,205,145)});bg.setCornerRadius(dp(button,12));button.setBackground(bg);button.setElevation(dp(button,1));}
    public static void styleGoogleButton(Button button){styleButton(button);}
    public static void styleStatus(TextView view){view.setTextColor(Color.rgb(88,65,28));view.setTextSize(13);view.setTypeface(Typeface.DEFAULT,Typeface.BOLD);view.setPadding(dp(view,13),dp(view,11),dp(view,13),dp(view,11));view.setBackground(surface(view,Color.rgb(250,240,215),Color.rgb(229,210,165),12));}
    public static void styleOutput(TextView view){view.setTextColor(INK);view.setTextSize(15);view.setLineSpacing(dp(view,3),1.05f);view.setPadding(dp(view,16),dp(view,16),dp(view,16),dp(view,18));view.setBackground(surface(view,Color.WHITE,Color.rgb(226,220,205),16));}
    public static void styleCard(TextView view){view.setTextColor(INK);view.setTextSize(14);view.setMinHeight(dp(view,44));view.setPadding(dp(view,13),dp(view,11),dp(view,13),dp(view,11));view.setBackground(surface(view,Color.WHITE,Color.rgb(226,220,205),14));}
    public static void addGap(LinearLayout page,Context context,int heightDp){View gap=new View(context);page.addView(gap,new LinearLayout.LayoutParams(1,dp(gap,heightDp)));}
    private static GradientDrawable surface(View view,int fill,int stroke,int radius){GradientDrawable d=new GradientDrawable();d.setColor(fill);d.setCornerRadius(dp(view,radius));d.setStroke(dp(view,1),stroke);return d;}
    private static int dp(View view,float value){return Math.round(value*view.getResources().getDisplayMetrics().density);}
    private static int dp(Context context,float value){return Math.round(value*context.getResources().getDisplayMetrics().density);}
}
