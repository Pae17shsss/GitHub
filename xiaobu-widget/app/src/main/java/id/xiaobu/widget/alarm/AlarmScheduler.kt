package id.xiaobu.widget.alarm

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import id.xiaobu.widget.MainActivity

object AlarmScheduler {
    const val ACTION_FIRE = "id.xiaobu.widget.ALARM_FIRE"
    const val EXTRA_ID = "alarm_id"

    private fun firePI(context: Context, id: Int): PendingIntent =
        PendingIntent.getBroadcast(
            context, id,
            Intent(context, AlarmReceiver::class.java).setAction(ACTION_FIRE).putExtra(EXTRA_ID, id),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

    private fun showPI(context: Context): PendingIntent =
        PendingIntent.getActivity(
            context, 0,
            Intent(context, MainActivity::class.java).putExtra(MainActivity.EXTRA_TAB, MainActivity.TAB_ALARM),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )

    fun canSchedule(context: Context): Boolean {
        val am = context.getSystemService(AlarmManager::class.java)
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    }

    /** Jadwalkan (atau batalkan kalau nonaktif). Mengembalikan waktu bunyi, atau null. */
    fun schedule(context: Context, alarm: Alarm): Long? {
        val am = context.getSystemService(AlarmManager::class.java)
        val pi = firePI(context, alarm.id)
        if (!alarm.enabled) {
            am.cancel(pi)
            return null
        }
        val at = Alarm.nextTrigger(alarm, System.currentTimeMillis())
        return try {
            // setAlarmClock: alarm "jam weker" resmi — tetap bunyi saat Doze/hemat baterai, dan ikon alarm muncul di status bar.
            am.setAlarmClock(AlarmManager.AlarmClockInfo(at, showPI(context)), pi)
            at
        } catch (e: SecurityException) {
            null
        }
    }

    fun cancel(context: Context, id: Int) {
        context.getSystemService(AlarmManager::class.java).cancel(firePI(context, id))
    }

    fun rescheduleAll(context: Context) {
        AlarmStore.all(context).forEach { schedule(context, it) }
    }

    /** Alarm aktif terdekat dan waktunya. */
    fun nextAlarm(context: Context): Pair<Alarm, Long>? {
        val now = System.currentTimeMillis()
        return AlarmStore.all(context).filter { it.enabled }
            .map { it to Alarm.nextTrigger(it, now) }
            .minByOrNull { it.second }
    }
}

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            AlarmScheduler.ACTION_FIRE -> {
                val id = intent.getIntExtra(AlarmScheduler.EXTRA_ID, -1)
                val alarm = AlarmStore.get(context, id) ?: return
                if (alarm.days.isEmpty()) {
                    AlarmStore.save(context, alarm.copy(enabled = false))   // alarm sekali: matikan setelah bunyi
                } else {
                    AlarmScheduler.schedule(context, alarm)                  // jadwalkan hari berikutnya
                }
                AlarmService.start(context, id, test = false)
            }
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_LOCKED_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            Intent.ACTION_TIME_CHANGED,
            Intent.ACTION_TIMEZONE_CHANGED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED,
            -> AlarmScheduler.rescheduleAll(context)
        }
    }
}
