package in.smvastroservices.smvastro;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class NativeAstroDashboardActivity extends Activity {
    private static final String FIREBASE="https://identitytoolkit.googleapis.com/v1/accounts:";
    private static final String BACKEND="https://smvastroservices.onrender.com";
    private static final String AUTHZ="https://smvastroservices.astroservices.workers.dev/api/auth/authorization";
    private static final int PICK_PHOTO=41;
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private LinearLayout page;
    private TextView message;
    private EditText email,password,name,phone,specialization,experience,bio,languages,callRate,chatRate,bank,account,accountNo,ifsc,upi;
    private String photoData="",sessionToken="",sessionUid="";

    @Override protected void onCreate(Bundle state){super.onCreate(state);showHome();}
    @Override protected void onDestroy(){worker.shutdownNow();super.onDestroy();}

    private void base(String subtitle){
        ScrollView scroll=new ScrollView(this);scroll.setFillViewport(true);
        page=new LinearLayout(this);page.setOrientation(LinearLayout.VERTICAL);page.setPadding(dp(20),dp(20),dp(20),dp(28));page.setBackgroundColor(Color.rgb(249,246,237));scroll.addView(page);
        NativeUi.addHeader(page,this,"SMV ASTRO",subtitle);
        message=new TextView(this);message.setTextColor(Color.rgb(112,76,27));message.setTextSize(13);message.setPadding(dp(4),dp(8),dp(4),dp(8));page.addView(message,params());setContentView(scroll);
    }
    private void showHome(){
        base("உங்கள் ஜோதிட சேவைகள் • Your astrology account");
        heading("Login / உள்நுழைவு");
        email=field("Email / மின்னஞ்சல்","name@example.com");password=field("Password / கடவுச்சொல்","Password");password.setInputType(129);
        button("Login / உள்நுழை",()->login());
        heading("Customer Registration / வாடிக்கையாளர் பதிவு");
        name=field("பெயர் / Name","Full name");phone=field("மொபைல் எண் / Mobile","Mobile number");
        button("Register Customer",()->registerCustomer());
        heading("Astrologer Registration / ஜோதிடர் பதிவு");
        button("Open Astrologer Registration",()->showAstrologerForm());
        note("Firebase Authentication • smv-astro");
    }
    private void showAstrologerForm(){
        base("ஜோதிடர் பதிவு • Astrologer Registration");
        heading("Login account details");email=field("Email","name@example.com");password=field("Password","At least 6 characters");password.setInputType(129);
        name=field("Name","Full name");phone=field("Mobile","Mobile number");
        specialization=field("Specialization","Vedic astrology");experience=field("Experience years","0");bio=field("Professional bio","About your experience");
        languages=field("Languages","Tamil, English");callRate=field("Call rate ₹/minute (1–30)","5");chatRate=field("Chat rate ₹/minute (1–30)","5");
        heading("Payout details");bank=field("Bank name","Bank");account=field("Account holder name","Name");accountNo=field("Account number","Account number");ifsc=field("IFSC","IFSC code");upi=field("UPI ID (optional)","name@bank");
        button("Choose profile photo",()->pickPhoto());button("Submit Astrologer Registration",()->registerAstrologer());button("Back",()->showHome());
    }
    private void login(){
        String e=val(email),p=val(password);if(e.isEmpty()||p.isEmpty()){setMessage("Email மற்றும் Password உள்ளிடவும்.");return;}
        task("Firebase Login...",()->{JSONObject auth=post(FIREBASE+"signInWithPassword?key="+BuildConfig.SMV_FIREBASE_API_KEY,new JSONObject().put("email",e).put("password",p).put("returnSecureToken",true),null);authorize(auth);});
    }
    private void registerCustomer(){
        String e=val(email),p=val(password),n=val(name),m=val(phone);
        if(e.isEmpty()||p.length()<6||n.isEmpty()||m.isEmpty()){setMessage("Email, 6+ எழுத்து Password, பெயர், மொபைல் தேவை.");return;}
        task("Customer account creation...",()->{
            JSONObject auth=post(FIREBASE+"signUp?key="+BuildConfig.SMV_FIREBASE_API_KEY,new JSONObject().put("email",e).put("password",p).put("returnSecureToken",true),null);
            String token=auth.getString("idToken");
            JSONObject profile=post(BACKEND+"/register-customer-profile",new JSONObject().put("name",n).put("phone",m).put("language","ta"),token);
            if(!profile.optBoolean("ok"))throw new Exception("Customer profile creation failed.");
            try{post(BACKEND+"/auth/send-verification-email",new JSONObject(),token);}catch(Exception ignored){}
            ui(()->{showHome();setMessage("பதிவு வெற்றி. Customer ID: "+profile.optString("publicId")+". Email verification செய்து Login செய்யவும்.");});
        });
    }
    private void registerAstrologer(){
        if(val(email).isEmpty()||val(password).length()<6||val(name).isEmpty()||val(phone).isEmpty()||photoData.isEmpty()){setMessage("Email, Password, பெயர், மொபைல், புகைப்படம் கட்டாயம்.");return;}
        task("Astrologer registration...",()->{
            JSONObject auth=post(FIREBASE+"signUp?key="+BuildConfig.SMV_FIREBASE_API_KEY,new JSONObject().put("email",val(email)).put("password",val(password)).put("returnSecureToken",true),null);
            String token=auth.getString("idToken");
            JSONObject payload=new JSONObject().put("name",val(name)).put("mobile",val(phone)).put("specialization",val(specialization))
                .put("experience",num(experience)).put("bio",val(bio)).put("languages",val(languages))
                .put("callPricePerMinute",num(callRate)).put("chatPricePerMinute",num(chatRate))
                .put("bankName",val(bank)).put("accountName",val(account)).put("accountNumber",val(accountNo))
                .put("ifsc",val(ifsc)).put("upi",val(upi)).put("photoData",photoData).put("language","ta");
            JSONObject result=post(BACKEND+"/register-astrologer-profile",payload,token);
            if(!result.optBoolean("ok"))throw new Exception("Astrologer application was not accepted.");
            try{post(BACKEND+"/auth/send-verification-email",new JSONObject(),token);}catch(Exception ignored){}
            ui(()->{showHome();setMessage("ஜோதிடர் பதிவு பெறப்பட்டது. ID: "+result.optString("publicId")+". Admin Approval நிலுவையில் உள்ளது.");});
        });
    }
    private void authorize(JSONObject auth)throws Exception{
        String token=auth.getString("idToken");JSONObject a=get(AUTHZ,token);
        if(!a.optBoolean("ok"))throw new Exception("Server authorization failed.");
        String role=a.optString("role","unknown").toLowerCase();boolean admin=a.optBoolean("isAdmin");
        if(admin){sessionToken=token;sessionUid=auth.optString("localId");ui(()->dashboard("Admin Dashboard","Admin permission verified by server."));}
        else if("customer".equals(role)){sessionToken=token;sessionUid=auth.optString("localId");ui(()->dashboard("Customer Dashboard","Customer account verified by server."));}
        else if("astrologer".equals(role)&&a.optBoolean("astrologerApproved")){sessionToken=token;sessionUid=auth.optString("localId");ui(()->dashboard("Astrologer Dashboard","Admin approval verified by server."));}
        else if("astrologer".equals(role))ui(()->{showHome();setMessage("உங்கள் Astrologer பதிவு Admin Approval நிலுவையில் உள்ளது.");});
        else throw new Exception("அனுமதிக்கப்பட்ட SMV ASTRO role இல்லை. முதலில் பதிவு செய்யவும்.");
    }
    private void dashboard(String title,String detail){base(title);heading(title);note(detail);note("Dashboard access is based only on the verified server authorization response.");button("Logout / வெளியேறு",()->{sessionToken="";sessionUid="";showHome();});}
    private void pickPhoto(){startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).setType("image/*"),PICK_PHOTO);}
    @Override protected void onActivityResult(int request,int result,Intent data){super.onActivityResult(request,result,data);if(request==PICK_PHOTO&&result==RESULT_OK&&data!=null&&data.getData()!=null){Uri uri=data.getData();task("Reading profile photo...",()->{try(InputStream in=getContentResolver().openInputStream(uri);ByteArrayOutputStream out=new ByteArrayOutputStream()){if(in==null)throw new Exception("Photo could not be read.");byte[] b=new byte[8192];int n;while((n=in.read(b))>0){out.write(b,0,n);if(out.size()>5*1024*1024)throw new Exception("Photo must be smaller than 5 MB.");}photoData="data:image/jpeg;base64,"+Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);ui(()->setMessage("Profile photo selected."));}});}}
    private JSONObject post(String url,JSONObject body,String token)throws Exception{return request(url,"POST",body,token);}
    private JSONObject get(String url,String token)throws Exception{return request(url,"GET",null,token);}
    private JSONObject request(String address,String method,JSONObject body,String token)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(address).openConnection();c.setRequestMethod(method);c.setConnectTimeout(20000);c.setReadTimeout(30000);c.setRequestProperty("Accept","application/json");
        if(token!=null)c.setRequestProperty("Authorization","Bearer "+token);
        if(body!=null){c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");c.getOutputStream().write(body.toString().getBytes(StandardCharsets.UTF_8));}
        int code=c.getResponseCode();InputStream in=code>=200&&code<300?c.getInputStream():c.getErrorStream();ByteArrayOutputStream out=new ByteArrayOutputStream();
        if(in!=null){byte[] b=new byte[8192];int n;while((n=in.read(b))>0)out.write(b,0,n);}String raw=new String(out.toByteArray(),StandardCharsets.UTF_8);c.disconnect();
        JSONObject json;try{json=new JSONObject(raw);}catch(Exception e){throw new Exception("Server response invalid (HTTP "+code+").");}
        if(code<200||code>=300)throw new Exception(json.optString("error",json.optString("message","Request failed (HTTP "+code+").")));return json;
    }
    private void task(String label,Work work){setMessage(label);worker.execute(()->{try{work.run();}catch(Exception e){ui(()->setMessage(e.getMessage()==null?"செயல்பாடு தோல்வியடைந்தது.":e.getMessage()));}});}
    private interface Work{void run()throws Exception;}private void ui(Runnable r){runOnUiThread(r);}
    private String val(EditText e){return e==null?"":e.getText().toString().trim();}private double num(EditText e){try{return Double.parseDouble(val(e));}catch(Exception ex){return 0;}}
    private void heading(String s){TextView v=new TextView(this);v.setText(s);v.setTextColor(Color.rgb(24,38,67));v.setTextSize(17);v.setTypeface(null,1);v.setPadding(0,dp(12),0,dp(5));page.addView(v,params());}
    private void note(String s){TextView v=new TextView(this);v.setText(s);v.setTextColor(Color.rgb(94,80,57));v.setTextSize(13);v.setPadding(dp(5),dp(8),dp(5),dp(8));page.addView(v,params());}
    private void setMessage(String s){if(message!=null)message.setText(s);}
    private EditText field(String label,String hint){TextView l=new TextView(this);l.setText(label);l.setTextColor(Color.rgb(37,48,70));l.setTextSize(13);l.setPadding(0,dp(8),0,dp(3));page.addView(l,params());EditText e=new EditText(this);e.setSingleLine(true);e.setTextSize(15);e.setHint(hint);e.setPadding(dp(13),dp(10),dp(13),dp(10));e.setBackground(NativeUi.inputBackground(this));page.addView(e,params());return e;}
    private void button(String label,Runnable action){Button b=new Button(this);b.setText(label);NativeUi.styleButton(b);b.setOnClickListener(v->action.run());LinearLayout.LayoutParams p=params();p.topMargin=dp(8);page.addView(b,p);}
    private LinearLayout.LayoutParams params(){return new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,ViewGroup.LayoutParams.WRAP_CONTENT);}private int dp(float v){return Math.round(v*getResources().getDisplayMetrics().density);}
}