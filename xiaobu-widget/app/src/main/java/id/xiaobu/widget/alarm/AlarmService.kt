package id.xiaobu.widget.alarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.provider.Settings
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import id.xiaobu.widget.R

/**
 * Membunyikan alarm sampai kuis selesai:
 * - volume alarm dipaksa maksimal (dicek ulang tiap detik),
 * - getar kuat berulang,
 * - layar kuis dimunculkan lagi kalau pengguna keluar.
 */
class AlarmService : Service() {

    companion object {
        private const val ACTION_START = "start"
        private const val ACTION_DISMISS = "dismiss"
        private const val EXTRA_TEST = "test"
        private const val CHANNEL = "xiaobu_alarm"
        private const val NOTIF_ID = 6001
        const val NOTIF_AUTO_STOP = 6002

        fun start(context: Context, id: Int, test: Boolean) {
            val i = Intent(context, AlarmService::class.java)
                .setAction(ACTION_START)
                .putExtra(AlarmScheduler.EXTRA_ID, id)
                .putExtra(EXTRA_TEST, test)
            ContextCompat.startForegroundService(context, i)
        }

        fun dismiss(context: Context) {
            context.startService(Intent(context, AlarmService::class.java).setAction(ACTION_DISMISS))
        }

        fun ensureChannel(context: Context) {
            val nm = context.getSystemService(NotificationManager::class.java)
            if (nm.getNotificationChannel(CHANNEL) != null) return
            val ch = NotificationChannel(CHANNEL, "Alarm Xiaobu", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "Alarm yang hanya bisa dimatikan dengan menjawab soal Mandarin"
                setSound(null, null)          // suara diputar sendiri oleh layanan
                enableVibration(false)        // getar juga diatur sendiri
                lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                setBypassDnd(true)
            }
            nm.createNotificationChannel(ch)
        }
    }

    private val handler = Handler(Looper.getMainLooper())
    private var player: MediaPlayer? = null
    private var vibrator: Vibrator? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var savedVolume = -1
    private var overlay: View? = null
    private var overlayShownAt = 0L
    private var ringing = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                val id = intent.getIntExtra(AlarmScheduler.EXTRA_ID, -1)
                val test = intent.getBooleanExtra(EXTRA_TEST, false)
                val alarm = AlarmStore.get(this, id) ?: Alarm(id = id)
                goForeground(alarm)
                if (!ringing) {
                    QuizSession.begin(this, alarm, test)
                    startRinging(alarm)
                }
                launchQuiz()
            }
            ACTION_DISMISS -> stopEverything()
            else -> if (!ringing) stopSelf()
        }
        return START_NOT_STICKY
    }

    /* ---------- notifikasi layar penuh ---------- */

    private fun quizIntent(): PendingIntent =
        PendingIntent.getActivity(
            this, 1,
            Intent(this, QuizActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_USER_ACTION),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

    private fun goForeground(alarm: Alarm) {
        ensureChannel(this)
        val n = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_alarm)
            .setContentTitle("⏰ ${alarm.timeText} — Bangun! 起床！")
            .setContentText("Jawab ${alarm.questions} soal Mandarin dengan benar untuk mematikan alarm")
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(true)
            .setAutoCancel(false)
            .setContentIntent(quizIntent())
            .setFullScreenIntent(quizIntent(), true)
            .build()
        n.flags = n.flags or Notification.FLAG_INSISTENT or Notification.FLAG_NO_CLEAR
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        } else {
            startForeground(NOTIF_ID, n)
        }
    }

    /* ---------- bunyi & getar ---------- */

    private fun startRinging(alarm: Alarm) {
        ringing = true
        val pm = getSystemService(PowerManager::class.java)
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "xiaobu:alarm").apply { acquire(3 * 60 * 60 * 1000L) }

        val audio = getSystemService(AudioManager::class.java)
        savedVolume = audio.getStreamVolume(AudioManager.STREAM_ALARM)
        forceMaxVolume()

        player = createPlayer(alarm) ?: createPlayer(alarm.copy(sound = Sound.SIREN))
        player?.start()

        if (alarm.vibrate) startVibration()

        handler.post(watchdog)
        if (alarm.autoStopMin > 0) handler.postDelayed(autoStop, alarm.autoStopMin * 60_000L)
    }

    private fun forceMaxVolume() {
        val audio = getSystemService(AudioManager::class.java)
        val max = audio.getStreamMaxVolume(AudioManager.STREAM_ALARM)
        if (audio.getStreamVolume(AudioManager.STREAM_ALARM) < max) {
            runCatching { audio.setStreamVolume(AudioManager.STREAM_ALARM, max, 0) }
        }
    }

    private fun createPlayer(alarm: Alarm): MediaPlayer? = runCatching {
        val uri: Uri = when (alarm.sound) {
            Sound.SIREN -> Uri.parse("android.resource://$packageName/${R.raw.xiaobu_siren}")
            Sound.MELODY -> Uri.parse("android.resource://$packageName/${R.raw.xiaobu_melody}")
            Sound.SYSTEM -> alarm.ringtoneUri?.let(Uri::parse)
                ?: RingtoneManager.getActualDefaultRingtoneUri(this, RingtoneManager.TYPE_ALARM)
                ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        }
        MediaPlayer().apply {
            setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build(),
            )
            setDataSource(this@AlarmService, uri)
            isLooping = true
            setVolume(1f, 1f)
            prepare()
        }
    }.getOrNull()

    private fun startVibration() {
        val v = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSystemService(VibratorManager::class.java).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
        vibrator = v
        // pola "dug-dug—dug-dug—" sekuat mungkin, diulang terus
        val timings = longArrayOf(0, 700, 150, 700, 150, 1200, 300)
        val amps = intArrayOf(0, 255, 0, 255, 0, 255, 0)
        val effect = if (v.hasAmplitudeControl()) VibrationEffect.createWaveform(timings, amps, 1)
        else VibrationEffect.createWaveform(timings, 1)
        val attrs = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build()
        @Suppress("DEPRECATION")
        v.vibrate(effect, attrs)
    }

    /* ---------- penjaga: volume tetap penuh & kuis tetap di depan ---------- */

    private val watchdog = object : Runnable {
        override fun run() {
            if (!ringing) return
            forceMaxVolume()
            if (player?.isPlaying == false) runCatching { player?.start() }
            if (QuizSession.visible) {
                hideOverlay()
            } else {
                showOverlay()
                // Android 15 hanya mengizinkan membuka layar dari latar belakang kalau ada jendela overlay yang terlihat,
                // jadi tunggu overlay tampil dulu sebelum membuka kuis lagi.
                if (overlay == null || System.currentTimeMillis() - overlayShownAt > 700) launchQuiz()
            }
            handler.postDelayed(this, 1000)
        }
    }

    private val autoStop = Runnable {
        if (!ringing) return@Runnable
        val nm = getSystemService(NotificationManager::class.java)
        val n = NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_alarm)
            .setContentTitle("Alarm berhenti otomatis")
            .setContentText("Alarm berbunyi ${QuizSession.alarm?.autoStopMin ?: 0} menit tanpa diselesaikan.")
            .setAutoCancel(true)
            .build()
        runCatching { nm.notify(NOTIF_AUTO_STOP, n) }
        stopEverything()
    }

    private fun launchQuiz() {
        runCatching {
            startActivity(
                Intent(this, QuizActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
            )
        }
    }

    private fun showOverlay() {
        if (overlay != null || !Settings.canDrawOverlays(this)) return
        val wm = getSystemService(WindowManager::class.java)
        val dp = resources.displayMetrics.density
        val view = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding((10 * dp).toInt(), (8 * dp).toInt(), (16 * dp).toInt(), (8 * dp).toInt())
            background = GradientDrawable().apply {
                cornerRadius = 28 * dp
                setColor(0xF7FFFFFF.toInt())
                setStroke((2 * dp).toInt(), 0xFFD9577A.toInt())
            }
            addView(ImageView(context).apply { setImageResource(R.drawable.hacimi_oops) }, LinearLayout.LayoutParams((48 * dp).toInt(), (48 * dp).toInt()))
            addView(TextView(context).apply {
                text = "Alarm masih bunyi!\nKetuk untuk jawab soal"
                setTextColor(0xFF2F2A45.toInt())
                textSize = 14f
                setTypeface(typeface, Typeface.BOLD)
                setPadding((8 * dp).toInt(), 0, 0, 0)
            })
            setOnClickListener { launchQuiz() }
        }
        val type = WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT,
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = (64 * dp).toInt()
        }
        runCatching {
            wm.addView(view, lp)
            overlay = view
            overlayShownAt = System.currentTimeMillis()
        }
    }

    private fun hideOverlay() {
        val v = overlay ?: return
        runCatching { getSystemService(WindowManager::class.java).removeView(v) }
        overlay = null
    }

    /* ---------- berhenti ---------- */

    private fun stopEverything() {
        ringing = false
        handler.removeCallbacksAndMessages(null)
        runCatching { player?.stop() }
        runCatching { player?.release() }
        player = null
        runCatching { vibrator?.cancel() }
        vibrator = null
        hideOverlay()
        if (savedVolume >= 0) {
            runCatching { getSystemService(AudioManager::class.java).setStreamVolume(AudioManager.STREAM_ALARM, savedVolume, 0) }
            savedVolume = -1
        }
        runCatching { if (wakeLock?.isHeld == true) wakeLock?.release() }
        wakeLock = null
        QuizSession.end()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        if (ringing) stopEverything()
        super.onDestroy()
    }
}
