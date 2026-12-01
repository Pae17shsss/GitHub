package id.xiaobu.widget.widget

import android.content.Context
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import id.xiaobu.widget.data.Settings
import java.util.concurrent.TimeUnit

/** Mengganti kata di semua widget secara berkala. */
class RotateWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result {
        WidgetOps.stepAll(applicationContext)
        return Result.success()
    }
}

object Rotation {
    private const val NAME = "xiaobu-rotate"

    fun schedule(context: Context, minutes: Int) {
        val wm = WorkManager.getInstance(context)
        if (minutes <= 0) {
            wm.cancelUniqueWork(NAME)
            return
        }
        val req = PeriodicWorkRequestBuilder<RotateWorker>(minutes.toLong().coerceAtLeast(15), TimeUnit.MINUTES)
            .setInitialDelay(minutes.toLong().coerceAtLeast(15), TimeUnit.MINUTES)
            .build()
        wm.enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, req)
    }

    fun cancel(context: Context) = WorkManager.getInstance(context).cancelUniqueWork(NAME)
}

class WordWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = WordWidget()

    override fun onEnabled(context: Context) {
        super.onEnabled(context)
        Rotation.schedule(context, Settings.read(context).rotateMinutes)
    }

    override fun onDisabled(context: Context) {
        super.onDisabled(context)
        Rotation.cancel(context)
    }
}
