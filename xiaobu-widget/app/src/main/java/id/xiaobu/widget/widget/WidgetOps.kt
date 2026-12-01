package id.xiaobu.widget.widget

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.glance.GlanceId
import androidx.glance.action.ActionParameters
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.state.getAppWidgetState
import androidx.glance.appwidget.state.updateAppWidgetState
import androidx.glance.appwidget.updateAll
import androidx.glance.state.PreferencesGlanceStateDefinition
import id.xiaobu.widget.data.Hacimi
import id.xiaobu.widget.data.Mood
import id.xiaobu.widget.data.Picker
import id.xiaobu.widget.data.Settings
import id.xiaobu.widget.data.XiaobuData

/** Status per widget (tiap widget di layar bisa menampilkan kata berbeda). */
object Keys {
    val IDX = intPreferencesKey("idx")
    val REVEAL = booleanPreferencesKey("reveal")
    val HIST = stringPreferencesKey("hist")
    val MOOD = stringPreferencesKey("mood")
    val LINE = stringPreferencesKey("line")
    val MOOD_AT = longPreferencesKey("moodAt")
}

object WidgetOps {
    private const val HISTORY = 30

    /** dir = 1: kata berikutnya (acak), dir = -1: kembali ke kata sebelumnya. */
    suspend fun step(context: Context, id: GlanceId, dir: Int) {
        val data = XiaobuData.get(context)
        val s = Settings.read(context)
        updateAppWidgetState(context, id) { p ->
            val cur = p[Keys.IDX] ?: -1
            val hist = p[Keys.HIST].orEmpty().split(',').mapNotNull { it.toIntOrNull() }.toMutableList()
            if (dir < 0) {
                if (hist.isNotEmpty()) {
                    p[Keys.IDX] = hist.removeAt(hist.lastIndex)
                } else {
                    p[Keys.MOOD] = Mood.OOPS.name
                    p[Keys.LINE] = "Ini kata pertama, belum ada yang sebelumnya!"
                    p[Keys.MOOD_AT] = System.currentTimeMillis()
                    p[Keys.HIST] = ""
                    return@updateAppWidgetState
                }
            } else {
                if (cur >= 0) hist.add(cur)
                while (hist.size > HISTORY) hist.removeAt(0)
                p[Keys.IDX] = Picker.random(data, s, cur).index
            }
            p[Keys.HIST] = hist.joinToString(",")
            p[Keys.REVEAL] = false
            p.remove(Keys.MOOD)
            p.remove(Keys.LINE)
            p.remove(Keys.MOOD_AT)
        }
        WordWidget().update(context, id)
    }

    suspend fun reveal(context: Context, id: GlanceId) {
        updateAppWidgetState(context, id) { p ->
            p[Keys.REVEAL] = true
            p[Keys.MOOD] = Mood.JOY.name
            p[Keys.LINE] = "Nah, itu artinya! 🎉"
            p[Keys.MOOD_AT] = System.currentTimeMillis()
        }
        WordWidget().update(context, id)
    }

    suspend fun poke(context: Context, id: GlanceId) {
        updateAppWidgetState(context, id) { p ->
            val last = p[Keys.LINE]
            p[Keys.MOOD] = listOf(Mood.JOY, Mood.WAVE, Mood.WOW, Mood.HAPPY).random().name
            p[Keys.LINE] = Hacimi.POKE_LINES.filter { it != last }.random()
            p[Keys.MOOD_AT] = System.currentTimeMillis()
        }
        WordWidget().update(context, id)
    }

    suspend fun ids(context: Context): List<GlanceId> =
        GlanceAppWidgetManager(context).getGlanceIds(WordWidget::class.java)

    /** Ganti kata di semua widget (dipakai saat level berubah & oleh pengganti otomatis). */
    suspend fun stepAll(context: Context) = ids(context).forEach { step(context, it, 1) }

    /** Gambar ulang semua widget (setelah tema/tampilan berubah). */
    suspend fun refreshAll(context: Context) = WordWidget().updateAll(context)

    /** Ganti kata di widget yang sedang menampilkan [wordIndex] (setelah ditandai hafal). */
    suspend fun replaceWord(context: Context, wordIndex: Int) {
        ids(context).forEach { id ->
            val st: Preferences = getAppWidgetState(context, PreferencesGlanceStateDefinition, id)
            if (st[Keys.IDX] == wordIndex) step(context, id, 1)
        }
    }
}

val DirKey = ActionParameters.Key<Int>("dir")

class StepAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        WidgetOps.step(context, glanceId, parameters[DirKey] ?: 1)
    }
}

class RevealAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        WidgetOps.reveal(context, glanceId)
    }
}

class PokeAction : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        WidgetOps.poke(context, glanceId)
    }
}
