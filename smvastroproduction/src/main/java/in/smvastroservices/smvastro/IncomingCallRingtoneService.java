package in.smvastroservices.smvastro;
import android.app.Notification;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Log;
public final class IncomingCallRingtoneService extends Service {
    public static final String ACTION_RING="in.smvastroservices.smvastro.ACTION_RING_INCOMING";
    public static final String ACTION_STOP_RINGING="in.smvastroservices.smvastro.ACTION_STOP_RINGING";
    public static final String ACTION_TEST_RING="in.smvastroservices.smvastro.ACTION_TEST_RING";
    private static final long RING_TIMEOUT_MILLIS=120_000L;
    private static final long TEST_RING_TIMEOUT_MILLIS=8_000L;
    private static final String LOG_TAG="SMVCallRingtone";
    private static volatile IncomingCallRingtoneService instance;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private MediaPlayer player;
    private Ringtone nativeRingtone;
    private String sessionId="",bookingId="";
    private int activeNotificationId=-1;
    private boolean foregroundStarted;
    private final Runnable ringTimeout=this::stopRingingNow;
    @Override public void onCreate(){super.onCreate();instance=this;NativeCallNotifications.createChannels(this);}
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if(intent==null){stopSelf(startId);return START_NOT_STICKY;}
        if(ACTION_STOP_RINGING.equals(intent.getAction())) {
            stopMatching(intent.getStringExtra(NativeCallNotifications.EXTRA_SESSION_ID),intent.getStringExtra(NativeCallNotifications.EXTRA_BOOKING_ID));
            return START_NOT_STICKY;
        }
        if(ACTION_TEST_RING.equals(intent.getAction())) {
            clearAudioAndTimeout();
            activeNotificationId=19998;
            try {
                Notification test=NativeCallNotifications.buildRingtoneTestNotification(this);
                if(Build.VERSION.SDK_INT>=29)startForeground(activeNotificationId,test,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                else startForeground(activeNotificationId,test);
                foregroundStarted=true;
                startLoopingRingtone();
                handler.postDelayed(ringTimeout,TEST_RING_TIMEOUT_MILLIS);
            } catch(Exception error) {
                Log.w(LOG_TAG,"Test ringtone foreground service could not start.",error);
                stopSelf(startId);
                NativeCallNotifications.showStandardAlert(this,"ringtone_test","SMV ASTRO ringtone test",
                        "Android could not start the ringtone service. Check notification permission and app sound settings.","","smv-ringtone-test");
            }
            return START_NOT_STICKY;
        }
        if(!ACTION_RING.equals(intent.getAction()))return START_NOT_STICKY;
        String requestedSession=value(intent,NativeCallNotifications.EXTRA_SESSION_ID);
        String requestedBooking=value(intent,NativeCallNotifications.EXTRA_BOOKING_ID);
        boolean sameSession=!requestedSession.isEmpty()&&requestedSession.equals(sessionId);
        boolean sameBooking=requestedSession.isEmpty()&&!requestedBooking.isEmpty()&&requestedBooking.equals(bookingId);
        boolean ringtoneAlreadyPlaying = (nativeRingtone != null && nativeRingtone.isPlaying())
                || (player != null && player.isPlaying());
        if(foregroundStarted&&(sameSession||sameBooking)&&ringtoneAlreadyPlaying)return START_NOT_STICKY;
        clearAudioAndTimeout();
        if(activeNotificationId>=0) {
            android.app.NotificationManager nm=(android.app.NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            if(nm!=null)nm.cancel(activeNotificationId);
        }
        sessionId=value(intent,NativeCallNotifications.EXTRA_SESSION_ID); bookingId=value(intent,NativeCallNotifications.EXTRA_BOOKING_ID);
        String type=value(intent,NativeCallNotifications.EXTRA_TYPE),mode=value(intent,NativeCallNotifications.EXTRA_MODE);
        String title=value(intent,NativeCallNotifications.EXTRA_TITLE),body=value(intent,NativeCallNotifications.EXTRA_BODY),tag=value(intent,NativeCallNotifications.EXTRA_TAG);
        activeNotificationId=NativeCallNotifications.notificationId(sessionId,bookingId);
        Notification incoming=NativeCallNotifications.buildIncomingNotification(this,title,body,type,mode,sessionId,bookingId,tag);
        try {
            if(Build.VERSION.SDK_INT>=29)startForeground(activeNotificationId,incoming,android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(activeNotificationId,incoming);
            foregroundStarted=true;
        } catch(Exception error) {
            Log.w(LOG_TAG,"Foreground ringtone service was blocked by Android.",error); stopSelf(startId);
            NativeCallNotifications.showStandardAlert(this,type,title,body,sessionId,bookingId);
            return START_NOT_STICKY;
        }
        startLoopingRingtone(); handler.removeCallbacks(ringTimeout); handler.postDelayed(ringTimeout,RING_TIMEOUT_MILLIS);
        return START_NOT_STICKY;
    }
    private void startLoopingRingtone() {
        Uri ringtone = RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_RINGTONE);
        if (ringtone == null) ringtone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
        if (ringtone == null) ringtone = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        if (ringtone == null) {
            Log.w(LOG_TAG, "No default Android ringtone is configured.");
            return;
        }

        // Android 9+ provides a native ringtone player with system-managed audio focus.
        // Prefer it on Android 10 devices; retain MediaPlayer as a compatibility fallback.
        if (Build.VERSION.SDK_INT >= 28) {
            Ringtone candidate = null;
            try {
                candidate = RingtoneManager.getRingtone(this, ringtone);
                if (candidate != null) {
                    candidate.setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
                    candidate.setLooping(true);
                    candidate.play();
                    if (candidate.isPlaying()) {
                        nativeRingtone = candidate;
                        Log.i(LOG_TAG, "Incoming alert is playing through Android native Ringtone.");
                        return;
                    }
                    candidate.stop();
                }
                Log.w(LOG_TAG, "Android native Ringtone did not start; trying MediaPlayer fallback.");
            } catch (Exception error) {
                if (candidate != null) {
                    try { candidate.stop(); } catch (Exception ignored) { }
                }
                Log.w(LOG_TAG, "Android native Ringtone playback failed; trying MediaPlayer fallback.", error);
            }
        }

        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            player.setDataSource(this, ringtone);
            player.setLooping(true);
            player.setOnErrorListener((mp, what, extra) -> {
                Log.w(LOG_TAG, "Ringtone playback failed: " + what + "/" + extra);
                clearPlayer();
                return true;
            });
            player.prepare();
            player.start();
        } catch (Exception error) {
            Log.w(LOG_TAG, "Could not play the device ringtone; the audible notification-channel fallback remains active.", error);
            clearPlayer();
        }
    }
    private void stopMatching(String sid,String bid) {
        String s=value(sid),b=value(bid); boolean unscoped=s.isEmpty()&&b.isEmpty();
        boolean matches=(!s.isEmpty()&&s.equals(sessionId))||(!b.isEmpty()&&b.equals(bookingId));
        if(unscoped||matches)stopRingingNow();
    }
    public static void startFor(Context context,String type,String mode,String sessionId,String bookingId,
                                String title,String body,String tag) {
        if(context==null)return;
        Intent ring=new Intent(context,IncomingCallRingtoneService.class)
            .setAction(ACTION_RING)
            .putExtra(NativeCallNotifications.EXTRA_TYPE,value(type))
            .putExtra(NativeCallNotifications.EXTRA_MODE,value(mode))
            .putExtra(NativeCallNotifications.EXTRA_SESSION_ID,value(sessionId))
            .putExtra(NativeCallNotifications.EXTRA_BOOKING_ID,value(bookingId))
            .putExtra(NativeCallNotifications.EXTRA_TITLE,value(title))
            .putExtra(NativeCallNotifications.EXTRA_BODY,value(body))
            .putExtra(NativeCallNotifications.EXTRA_TAG,value(tag));
        try {
            if(Build.VERSION.SDK_INT>=26)context.startForegroundService(ring); else context.startService(ring);
        } catch(Exception error) {
            Log.w(LOG_TAG,"Could not start native ringtone service.",error);
            NativeCallNotifications.showStandardAlert(context,value(type),value(title),value(body),value(sessionId),value(bookingId));
        }
    }
    public static void startTest(Context context) {
        if(context==null)return;
        Intent test=new Intent(context,IncomingCallRingtoneService.class).setAction(ACTION_TEST_RING);
        try {
            if(Build.VERSION.SDK_INT>=26)context.startForegroundService(test); else context.startService(test);
        } catch(Exception error) {
            Log.w(LOG_TAG,"Could not start Native Android ringtone test.",error);
            NativeCallNotifications.showStandardAlert(context,"ringtone_test","SMV ASTRO ringtone test",
                    "Could not start the ringtone service. Check Android notification and sound settings.","","smv-ringtone-test");
        }
    }
    public static void stopFor(Context context,String sessionId,String bookingId) {
        if(context==null)return;
        IncomingCallRingtoneService active=instance;
        if(active!=null){active.stopMatching(sessionId,bookingId);return;}
        context.stopService(new Intent(context,IncomingCallRingtoneService.class));
    }
    private void stopRingingNow() {
        handler.removeCallbacks(ringTimeout);clearPlayer();
        if(activeNotificationId>=0){android.app.NotificationManager nm=(android.app.NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(nm!=null)nm.cancel(activeNotificationId);}
        if(foregroundStarted){if(Build.VERSION.SDK_INT>=24)stopForeground(STOP_FOREGROUND_REMOVE);else stopForeground(true);foregroundStarted=false;}
        activeNotificationId=-1;sessionId="";bookingId="";stopSelf();
    }
    private void clearAudioAndTimeout(){handler.removeCallbacks(ringTimeout);clearPlayer();}
    private void clearPlayer(){if(nativeRingtone!=null){try{nativeRingtone.stop();}catch(Exception ignored){}nativeRingtone=null;}if(player!=null){try{if(player.isPlaying())player.stop();}catch(Exception ignored){}try{player.reset();player.release();}catch(Exception ignored){}player=null;}}
    private static String value(Intent intent,String key){String v=intent==null?null:intent.getStringExtra(key);return v==null?"":v.trim();}
    private static String value(String value){return value==null?"":value.trim();}
    @Override public void onDestroy(){clearAudioAndTimeout();if(activeNotificationId>=0){android.app.NotificationManager nm=(android.app.NotificationManager)getSystemService(NOTIFICATION_SERVICE);if(nm!=null)nm.cancel(activeNotificationId);}if(foregroundStarted){if(Build.VERSION.SDK_INT>=24)stopForeground(STOP_FOREGROUND_REMOVE);else stopForeground(true);}if(instance==this)instance=null;super.onDestroy();}
    @Override public IBinder onBind(Intent intent){return null;}
}
