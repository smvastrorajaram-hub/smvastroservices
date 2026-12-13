package in.smvastroservices.live;

import android.content.Context;
import android.media.AudioManager;
import org.json.JSONArray;
import org.json.JSONObject;
import org.webrtc.AudioSource;
import org.webrtc.AudioTrack;
import org.webrtc.DataChannel;
import org.webrtc.IceCandidate;
import org.webrtc.MediaConstraints;
import org.webrtc.MediaStream;
import org.webrtc.PeerConnection;
import org.webrtc.PeerConnectionFactory;
import org.webrtc.RtpReceiver;
import org.webrtc.RtpTransceiver;
import org.webrtc.SdpObserver;
import org.webrtc.SessionDescription;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Native voice leg of a Live Call. It speaks the exact signalling the website uses
 * (POST /live/sessions/:id/signal with types offer / answer / ice), so a native customer can
 * call a web astrologer and the other way round. The Customer creates the offer; the
 * Astrologer answers - identical to smvLiveStartOffer / smvLiveProcessSignal on the web.
 */
public final class SmvVoice {
    public interface Callback {
        void onSignal(String type, JSONObject payload);   // send to /signal
        void onState(String state);                       // new | connecting | connected | failed | closed
        void onError(String message);
    }

    private final Context app;
    private final Callback callback;
    private final boolean makesOffer;
    private PeerConnectionFactory factory;
    private PeerConnection peer;
    private AudioSource audioSource;
    private AudioTrack audioTrack;
    private AudioManager audioManager;
    private int previousMode = AudioManager.MODE_NORMAL;
    private boolean previousSpeaker = false;
    private final List<IceCandidate> queuedIce = new ArrayList<>();
    private volatile boolean remoteSet = false, closed = false;
    private static boolean factoryInitialised = false;

    public SmvVoice(Context context, boolean makesOffer, Callback callback) {
        this.app = context.getApplicationContext();
        this.makesOffer = makesOffer;
        this.callback = callback;
    }

    public synchronized void start(JSONArray iceServersJson) {
        if (peer != null || closed) return;
        try {
            if (!factoryInitialised) {
                PeerConnectionFactory.initialize(PeerConnectionFactory.InitializationOptions.builder(app).createInitializationOptions());
                factoryInitialised = true;
            }
            factory = PeerConnectionFactory.builder().createPeerConnectionFactory();
            audioManager = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
            previousMode = audioManager.getMode(); previousSpeaker = audioManager.isSpeakerphoneOn();
            audioManager.setMode(AudioManager.MODE_IN_COMMUNICATION);
            audioManager.setSpeakerphoneOn(false);

            List<PeerConnection.IceServer> servers = new ArrayList<>();
            if (iceServersJson != null) {
                for (int i = 0; i < iceServersJson.length(); i++) {
                    JSONObject item = iceServersJson.optJSONObject(i);
                    if (item == null) continue;
                    List<String> urls = new ArrayList<>();
                    Object raw = item.opt("urls");
                    if (raw instanceof JSONArray) { JSONArray a = (JSONArray) raw; for (int k = 0; k < a.length(); k++) urls.add(a.optString(k)); }
                    else if (raw != null) urls.add(String.valueOf(raw));
                    if (urls.isEmpty()) continue;
                    PeerConnection.IceServer.Builder builder = PeerConnection.IceServer.builder(urls);
                    if (item.has("username")) builder.setUsername(item.optString("username"));
                    if (item.has("credential")) builder.setPassword(item.optString("credential"));
                    servers.add(builder.createIceServer());
                }
            }
            if (servers.isEmpty()) servers.add(PeerConnection.IceServer.builder("stun:stun.l.google.com:19302").createIceServer());

            PeerConnection.RTCConfiguration config = new PeerConnection.RTCConfiguration(servers);
            config.sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN;
            peer = factory.createPeerConnection(config, new PeerConnection.Observer() {
                @Override public void onSignalingChange(PeerConnection.SignalingState s) { }
                @Override public void onIceConnectionChange(PeerConnection.IceConnectionState s) {
                    if (s == PeerConnection.IceConnectionState.CONNECTED || s == PeerConnection.IceConnectionState.COMPLETED) callback.onState("connected");
                    else if (s == PeerConnection.IceConnectionState.FAILED) callback.onState("failed");
                    else if (s == PeerConnection.IceConnectionState.CHECKING) callback.onState("connecting");
                }
                @Override public void onIceConnectionReceivingChange(boolean b) { }
                @Override public void onIceGatheringChange(PeerConnection.IceGatheringState s) { }
                @Override public void onIceCandidate(IceCandidate c) {
                    try {
                        JSONObject candidate = new JSONObject().put("candidate", c.sdp).put("sdpMid", c.sdpMid).put("sdpMLineIndex", c.sdpMLineIndex);
                        callback.onSignal("ice", new JSONObject().put("candidate", candidate));
                    } catch (Exception ignored) { }
                }
                @Override public void onIceCandidatesRemoved(IceCandidate[] c) { }
                @Override public void onAddStream(MediaStream s) { }
                @Override public void onRemoveStream(MediaStream s) { }
                @Override public void onDataChannel(DataChannel d) { }
                @Override public void onRenegotiationNeeded() { }
                @Override public void onAddTrack(RtpReceiver receiver, MediaStream[] streams) {
                    enableRemoteAudio(receiver);
                }
                @Override public void onTrack(RtpTransceiver transceiver) {
                    if (transceiver != null) enableRemoteAudio(transceiver.getReceiver());
                }
            });
            if (peer == null) throw new IllegalStateException("PeerConnection could not be created.");

            MediaConstraints audioConstraints = new MediaConstraints();
            audioConstraints.mandatory.add(new MediaConstraints.KeyValuePair("googEchoCancellation", "true"));
            audioConstraints.mandatory.add(new MediaConstraints.KeyValuePair("googNoiseSuppression", "true"));
            audioConstraints.mandatory.add(new MediaConstraints.KeyValuePair("googAutoGainControl", "true"));
            audioSource = factory.createAudioSource(audioConstraints);
            audioTrack = factory.createAudioTrack("smv-audio", audioSource);
            peer.addTrack(audioTrack, Collections.singletonList("smv-stream"));
            callback.onState("new");
            if (makesOffer) createOffer();
        } catch (Exception error) {
            callback.onError("Microphone / WebRTC தொடங்க முடியவில்லை: " + error.getMessage());
            close();
        }
    }

    private static void enableRemoteAudio(RtpReceiver receiver) {
        if (receiver == null) return;
        org.webrtc.MediaStreamTrack remote = receiver.track();
        if (remote instanceof AudioTrack) ((AudioTrack) remote).setEnabled(true);
    }

    private void createOffer() {
        PeerConnection activePeer = peer;
        if (closed || activePeer == null) return;
        MediaConstraints constraints = new MediaConstraints();
        constraints.mandatory.add(new MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"));
        activePeer.createOffer(new SimpleSdp() {
            @Override public void onCreateSuccess(SessionDescription sdp) {
                if (closed || peer != activePeer) return;
                activePeer.setLocalDescription(new SimpleSdp() {
                    @Override public void onSetSuccess() {
                        if (!closed && peer == activePeer) sendDescription(sdp);
                    }
                    @Override public void onSetFailure(String e) { if (!closed) callback.onError("Offer set failed: " + e); }
                }, sdp);
            }
            @Override public void onCreateFailure(String e) { if (!closed) callback.onError("Offer failed: " + e); }
        }, constraints);
    }

    private void sendDescription(SessionDescription sdp) {
        if (closed) return;
        try { callback.onSignal(sdp.type == SessionDescription.Type.OFFER ? "offer" : "answer",
                new JSONObject().put("type", sdp.type.canonicalForm()).put("sdp", sdp.description)); }
        catch (Exception ignored) { }
    }

    /** Feed an incoming signal (from SSE or the /signals recovery poll). Returns false if it must be retried. */
    public synchronized boolean handleSignal(String type, JSONObject payload) {
        PeerConnection activePeer = peer;
        if (activePeer == null || closed || payload == null) return false;
        try {
            if ("offer".equals(type) || "answer".equals(type)) {
                JSONObject description = payload.optJSONObject("description") != null ? payload.optJSONObject("description") : payload;
                SessionDescription remote = new SessionDescription(
                    "offer".equals(type) ? SessionDescription.Type.OFFER : SessionDescription.Type.ANSWER,
                    description.optString("sdp"));
                activePeer.setRemoteDescription(new SimpleSdp() {
                    @Override public void onSetSuccess() {
                        synchronized (SmvVoice.this) {
                            if (closed || peer != activePeer) return;
                            remoteSet = true;
                            for (IceCandidate c : queuedIce) activePeer.addIceCandidate(c);
                            queuedIce.clear();
                        }
                        if ("offer".equals(type)) createAnswer();
                    }
                    @Override public void onSetFailure(String e) { if (!closed) callback.onError("Remote description failed: " + e); }
                }, remote);
            } else if ("ice".equals(type)) {
                JSONObject c = payload.optJSONObject("candidate") != null ? payload.optJSONObject("candidate") : payload;
                IceCandidate candidate = new IceCandidate(c.optString("sdpMid", "0"), c.optInt("sdpMLineIndex", 0), c.optString("candidate"));
                if (!remoteSet) queuedIce.add(candidate); else activePeer.addIceCandidate(candidate);
            }
            return true;
        } catch (Exception error) { return false; }
    }

    private void createAnswer() {
        PeerConnection activePeer = peer;
        if (closed || activePeer == null) return;
        MediaConstraints constraints = new MediaConstraints();
        constraints.mandatory.add(new MediaConstraints.KeyValuePair("OfferToReceiveAudio", "true"));
        activePeer.createAnswer(new SimpleSdp() {
            @Override public void onCreateSuccess(SessionDescription sdp) {
                if (closed || peer != activePeer) return;
                activePeer.setLocalDescription(new SimpleSdp() {
                    @Override public void onSetSuccess() {
                        if (!closed && peer == activePeer) sendDescription(sdp);
                    }
                    @Override public void onSetFailure(String e) { if (!closed) callback.onError("Answer set failed: " + e); }
                }, sdp);
            }
            @Override public void onCreateFailure(String e) { if (!closed) callback.onError("Answer failed: " + e); }
        }, constraints);
    }

    public void setMuted(boolean muted) { if (audioTrack != null) audioTrack.setEnabled(!muted); }
    public void setSpeaker(boolean on) { if (audioManager != null) audioManager.setSpeakerphoneOn(on); }
    public boolean started() { return peer != null; }

    public synchronized void close() {
        if (closed) return;
        closed = true;

        PeerConnection oldPeer = peer;
        AudioTrack oldTrack = audioTrack;
        AudioSource oldSource = audioSource;
        PeerConnectionFactory oldFactory = factory;
        peer = null;
        audioTrack = null;
        audioSource = null;
        factory = null;
        queuedIce.clear();

        try { if (oldPeer != null) oldPeer.close(); } catch (Exception ignored) { }
        try { if (oldPeer != null) oldPeer.dispose(); } catch (Exception ignored) { }
        try { if (oldTrack != null) oldTrack.setEnabled(false); } catch (Exception ignored) { }
        try { if (oldTrack != null) oldTrack.dispose(); } catch (Exception ignored) { }
        try { if (oldSource != null) oldSource.dispose(); } catch (Exception ignored) { }
        try { if (oldFactory != null) oldFactory.dispose(); } catch (Exception ignored) { }
        if (audioManager != null) {
            try { audioManager.setMode(previousMode); audioManager.setSpeakerphoneOn(previousSpeaker); }
            catch (Exception ignored) { }
            audioManager = null;
        }
        callback.onState("closed");
    }

    private abstract static class SimpleSdp implements SdpObserver {
        @Override public void onCreateSuccess(SessionDescription sdp) { }
        @Override public void onSetSuccess() { }
        @Override public void onCreateFailure(String error) { }
        @Override public void onSetFailure(String error) { }
    }
}
