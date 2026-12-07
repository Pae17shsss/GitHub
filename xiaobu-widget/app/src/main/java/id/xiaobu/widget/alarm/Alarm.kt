package id.xiaobu.widget.alarm

import android.content.Context
import id.xiaobu.widget.data.MeaningLang
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.TimeZone

/** Nada alarm. SYSTEM memakai nada yang dipilih dari HP (uri). */
enum class Sound(val label: String) {
    SIREN("Sirene Xiaobu (paling berisik)"),
    MELODY("Melodi Xiaobu"),
    SYSTEM("Nada alarm HP"),
}

data class Alarm(
    val id: Int,
    val hour: Int = 6,
    val minute: Int = 0,
    /** Calendar.SUNDAY..SATURDAY. Kosong = sekali saja. */
    val days: Set<Int> = emptySet(),
    val enabled: Boolean = true,
    val label: String = "",
    val questions: Int = 10,
    val levels: Set<Int> = setOf(0, 1, 2, 3),
    val types: Set<QType> = QType.entries.toSet(),
    val lang: MeaningLang = MeaningLang.ID,
    val sound: Sound = Sound.SIREN,
    val ringtoneUri: String? = null,
    val ringtoneTitle: String? = null,
    val vibrate: Boolean = true,
    /** Berhenti sendiri setelah sekian menit (0 = tidak pernah). */
    val autoStopMin: Int = 60,
) {
    val timeText: String get() = "%02d:%02d".format(hour, minute)

    fun toJson(): JSONObject = JSONObject()
        .put("id", id).put("hour", hour).put("minute", minute)
        .put("days", JSONArray(days.sorted()))
        .put("enabled", enabled).put("label", label).put("questions", questions)
        .put("levels", JSONArray(levels.sorted()))
        .put("types", JSONArray(types.map { it.name }))
        .put("lang", lang.name).put("sound", sound.name)
        .put("ringtoneUri", ringtoneUri ?: JSONObject.NULL).put("ringtoneTitle", ringtoneTitle ?: JSONObject.NULL)
        .put("vibrate", vibrate).put("autoStopMin", autoStopMin)

    companion object {
        fun fromJson(o: JSONObject): Alarm {
            fun ints(k: String): Set<Int> = o.optJSONArray(k)?.let { a -> (0 until a.length()).map { a.getInt(it) }.toSet() } ?: emptySet()
            val d = Alarm(id = o.getInt("id"))
            return Alarm(
                id = o.getInt("id"),
                hour = o.optInt("hour", d.hour),
                minute = o.optInt("minute", d.minute),
                days = ints("days"),
                enabled = o.optBoolean("enabled", true),
                label = o.optString("label", ""),
                questions = o.optInt("questions", d.questions).coerceIn(1, 30),
                levels = ints("levels").ifEmpty { d.levels },
                types = o.optJSONArray("types")?.let { a ->
                    (0 until a.length()).mapNotNull { runCatching { QType.valueOf(a.getString(it)) }.getOrNull() }.toSet()
                }?.ifEmpty { null } ?: d.types,
                lang = runCatching { MeaningLang.valueOf(o.optString("lang")) }.getOrDefault(d.lang),
                sound = runCatching { Sound.valueOf(o.optString("sound")) }.getOrDefault(d.sound),
                ringtoneUri = o.optString("ringtoneUri").takeIf { it.isNotBlank() && it != "null" },
                ringtoneTitle = o.optString("ringtoneTitle").takeIf { it.isNotBlank() && it != "null" },
                vibrate = o.optBoolean("vibrate", true),
                autoStopMin = o.optInt("autoStopMin", d.autoStopMin),
            )
        }

        /** Waktu bunyi berikutnya (milidetik) setelah [now]. Murni, jadi bisa diuji. */
        fun nextTrigger(a: Alarm, now: Long, tz: TimeZone = TimeZone.getDefault()): Long {
            val cal = Calendar.getInstance(tz).apply {
                timeInMillis = now
                set(Calendar.HOUR_OF_DAY, a.hour)
                set(Calendar.MINUTE, a.minute)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            if (cal.timeInMillis <= now) cal.add(Calendar.DAY_OF_MONTH, 1)
            if (a.days.isNotEmpty()) {
                var guard = 0
                while (cal.get(Calendar.DAY_OF_WEEK) !in a.days && guard++ < 8) cal.add(Calendar.DAY_OF_MONTH, 1)
            }
            return cal.timeInMillis
        }
    }
}

/** Penyimpanan alarm. Memakai penyimpanan "device protected" supaya alarm tetap jalan setelah HP restart sebelum dibuka. */
object AlarmStore {
    private const val FILE = "xiaobu_alarms"

    private fun prefs(context: Context) =
        context.createDeviceProtectedStorageContext().getSharedPreferences(FILE, Context.MODE_PRIVATE)

    fun all(context: Context): List<Alarm> {
        val raw = prefs(context).getString("alarms", null) ?: return emptyList()
        return runCatching {
            val a = JSONArray(raw)
            (0 until a.length()).map { Alarm.fromJson(a.getJSONObject(it)) }
        }.getOrDefault(emptyList()).sortedWith(compareBy({ it.hour }, { it.minute }))
    }

    fun get(context: Context, id: Int): Alarm? = all(context).firstOrNull { it.id == id }

    private fun write(context: Context, list: List<Alarm>) {
        prefs(context).edit().putString("alarms", JSONArray(list.map { it.toJson() }).toString()).commit()
    }

    fun save(context: Context, alarm: Alarm) {
        val list = all(context).filter { it.id != alarm.id } + alarm
        write(context, list)
    }

    fun delete(context: Context, id: Int) = write(context, all(context).filter { it.id != id })

    fun newId(context: Context): Int = (all(context).maxOfOrNull { it.id } ?: 0) + 1
}
