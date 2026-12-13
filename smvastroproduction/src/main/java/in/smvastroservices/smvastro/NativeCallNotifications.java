package in.smvastroservices.smvastro;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import java.util.Map;
public final class NativeCallNotifications {
    // New IDs are required because Android persists the old v1 silent-channel settings.
    public static final String CHANNEL_INCOMING = "smv_native_incoming_call_v2";
    public static final String CHANNEL_ALERTS = "smv_native_background_alerts_v2";
    public static final String EXTRA_TYPE="smv_native_type", EXTRA_MODE="smv_native_mode", EXTRA_SESSION_ID="smv_native_session_id",
        EXTRA_BOOKING_ID="smv_native_booking_id", EXTRA_TITLE="smv_native_title", EXTRA_BODY="smv_native_body",
        EXTRA_TAG="smv_native_tag", EXTRA_NOTIFICATION_ID="smv_native_notification_id";
    private NativeCallNotifications() {}
    public static void createChannels(Context context) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        if(manager==null)return;
        Uri ringtone=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if(ringtone==null)ringtone=RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        AudioAttributes ringAttributes=new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        NotificationChannel incoming=new NotificationChannel(CHANNEL_INCOMING,"Incoming SMV ASTRO Calls and Chats",NotificationManager.IMPORTANCE_HIGH);
        incoming.setDescription("Audible ringtone alerts for incoming Live and Scheduled Call/Chat requests.");
        incoming.setSound(ringtone,ringAttributes); incoming.enableVibration(true); incoming.setShowBadge(true);
        manager.createNotificationChannel(incoming);
        NotificationChannel alerts=new NotificationChannel(CHANNEL_ALERTS,"SMV ASTRO Background Alerts",NotificationManager.IMPORTANCE_HIGH);
        alerts.setDescription("Audible ringtone fallback for scheduled bookings and notification tests.");
        alerts.setSound(ringtone,ringAttributes);
        alerts.enableVibration(true); manager.createNotificationChannel(alerts);
    }
    public static Notification buildRingtoneTestNotification(Context context) {
        createChannels(context);
        Notification.Builder builder=Build.VERSION.SDK_INT>=26
                ? new Notification.Builder(context,CHANNEL_ALERTS) : new Notification.Builder(context);
        return builder.setSmallIcon(R.drawable.smv_notification_call)
            .setContentTitle("SMV ASTRO ringtone test")
            .setContentText("The Native Android ringtone test is running.")
            .setCategory(Notification.CATEGORY_STATUS)
            .setOngoing(true)
            .setAutoCancel(false)
            .setColor(0xFF24103F)
            .build();
    }
    public static int notificationId(String sessionId,String bookingId) {
        String id=!empty(sessionId)?sessionId:bookingId; if(empty(id))id="smv-incoming";
        return 14000+((id.hashCode()&0x7fffffff)%5000);
    }
    public static Notification buildIncomingNotification(Context context,String title,String body,String type,String mode,String sessionId,String bookingId,String tag) {
        createChannels(context);
        int id=notificationId(sessionId,bookingId);
        Intent incoming=new Intent(context,IncomingCallActivity.class).putExtra(EXTRA_TYPE,type).putExtra(EXTRA_MODE,mode)
            .putExtra(EXTRA_SESSION_ID,sessionId).putExtra(EXTRA_BOOKING_ID,bookingId).putExtra(EXTRA_TITLE,title)
            .putExtra(EXTRA_BODY,body).putExtra(EXTRA_TAG,tag).putExtra(EXTRA_NOTIFICATION_ID,id);
        // Keep the full-screen ringing UI in its own excluded task. Tapping Open
        // launches the static native dashboard; no WebView or web route is opened.
        incoming.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS|Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent call=PendingIntent.getActivity(context,id,incoming,PendingIntent.FLAG_UPDATE_CURRENT|immutableFlag());
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,CHANNEL_INCOMING):new Notification.Builder(context);
        String safeTitle=empty(title)?"Incoming SMV ASTRO request":title;
        String safeBody=empty(body)?"A Customer is waiting. Open SMV ASTRO to respond.":body;
        return builder.setSmallIcon(R.drawable.smv_notification_call).setContentTitle(safeTitle).setContentText(safeBody)
            .setStyle(new Notification.BigTextStyle().bigText(safeBody)).setCategory(Notification.CATEGORY_CALL)
            .setVisibility(Notification.VISIBILITY_PUBLIC).setPriority(Notification.PRIORITY_MAX).setOngoing(true)
            .setAutoCancel(false).setOnlyAlertOnce(false)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setVibrate(new long[]{0,700,350,700})
            .setColor(0xFF24103F).setContentIntent(call).setFullScreenIntent(call,true).build();
    }
    public static void showStandardAlert(Context context,Map<String,String> data) {
        showStandardAlert(context,value(data,"type"),value(data,"title"),value(data,"body"),
            value(data,"sessionId"),value(data,"bookingId"));
    }
    public static void showStandardAlert(Context context,String type,String title,String body,String sessionId,String bookingId) {
        createChannels(context);
        Intent open=mainIntent(context,type,"",sessionId,bookingId); int id=notificationId(sessionId,bookingId)+6000;
        PendingIntent pending=PendingIntent.getActivity(context,id,open,PendingIntent.FLAG_UPDATE_CURRENT|immutableFlag());
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(context,CHANNEL_ALERTS):new Notification.Builder(context);
        Notification notification=builder.setSmallIcon(R.drawable.smv_notification_call)
            .setContentTitle(empty(title)?"SMV ASTRO Alert":title).setContentText(empty(body)?"Open SMV ASTRO to review the request.":body)
            .setAutoCancel(true).setCategory("scheduled_booking".equals(type)||"scheduled_booking_reminder".equals(type)?Notification.CATEGORY_EVENT:Notification.CATEGORY_STATUS)
            .setPriority(Notification.PRIORITY_HIGH)
            .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE))
            .setVibrate(new long[]{0,700,350,700})
            .setContentIntent(pending).setColor(0xFF24103F).build();
        NotificationManager manager=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE); if(manager!=null)manager.notify(id,notification);
    }
    static Intent mainIntent(Context context,String type,String mode,String sessionId,String bookingId) {
        return new Intent(context,NativeAstroDashboardActivity.class)
            .putExtra(EXTRA_TYPE,type)
            .putExtra(EXTRA_MODE,mode)
            .putExtra(EXTRA_SESSION_ID,sessionId)
            .putExtra(EXTRA_BOOKING_ID,bookingId)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK|Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
    }
    static int immutableFlag(){return Build.VERSION.SDK_INT>=23?PendingIntent.FLAG_IMMUTABLE:0;}
    static boolean empty(String value){return value==null||value.trim().isEmpty();}
    private static String value(Map<String,String> data,String key){return data==null?"":String.valueOf(data.getOrDefault(key,"")).trim();}
}
