package com.lemvi.bandclick

import android.app.*
import android.content.Intent
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.os.*

class PlayerService : Service() {
    companion object { var dispatch: ((String) -> Unit)? = null }
    private lateinit var session: MediaSession
    private lateinit var wake: PowerManager.WakeLock
    private val main = Handler(Looper.getMainLooper())
    private val pulse = object : Runnable {
        override fun run() {
            dispatch?.invoke("tick") ?: return stopSelf()
            main.postDelayed(this, 250)
        }
    }
    override fun onBind(i: Intent?) = null
    override fun onCreate() {
        super.onCreate()
        val channel = "live"
        getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(channel, "Playback", NotificationManager.IMPORTANCE_LOW))
        session = MediaSession(this, "BandClick")
        session.setCallback(object : MediaSession.Callback() {
            override fun onStop() { dispatch?.invoke("stop"); stopSelf() }
            override fun onPause() = onStop()
        })
        session.setPlaybackState(PlaybackState.Builder().setActions(PlaybackState.ACTION_STOP)
            .setState(PlaybackState.STATE_PLAYING, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f).build())
        session.isActive = true
        val stop = PendingIntent.getService(this, 1, Intent(this, PlayerService::class.java).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
        val open = PendingIntent.getActivity(this, 2, Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val notice = Notification.Builder(this, channel).setContentTitle("BandClick")
            .setContentText("Click playing").setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(open).setOngoing(true)
            .addAction(Notification.Action.Builder(android.R.drawable.ic_delete, "Stop", stop).build())
            .setStyle(Notification.MediaStyle().setMediaSession(session.sessionToken).setShowActionsInCompactView(0)).build()
        startForeground(7, notice)
        wake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"BandClick:Playback")
        wake.acquire()
        main.post(pulse)
    }
    override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
        if (i?.action == "stop") { dispatch?.invoke("stop"); stopSelf() }
        return START_NOT_STICKY
    }
    override fun onDestroy() {
        main.removeCallbacks(pulse)
        session.release()
        if (wake.isHeld) wake.release()
        super.onDestroy()
    }
}
