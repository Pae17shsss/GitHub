package id.xiaobu.widget.data

import id.xiaobu.widget.R
import java.util.Calendar

/** Ekspresi maskot Hacimi (gambar dari Xiaobu, ditambah pose "menunjuk"). */
enum class Mood(val drawable: Int) {
    HAPPY(R.drawable.hacimi_happy),
    JOY(R.drawable.hacimi_joy),
    WOW(R.drawable.hacimi_wow),
    THINK(R.drawable.hacimi_think),
    OOPS(R.drawable.hacimi_oops),
    SLEEPY(R.drawable.hacimi_sleepy),
    WAVE(R.drawable.hacimi_wave),
    POINT(R.drawable.hacimi_point),
}

object Hacimi {
    /** Kalimat saat Hacimi disentuh (sama dengan di app Xiaobu). */
    val POKE_LINES = listOf(
        "加油！ Semangat!",
        "Hehe, geli!",
        "Satu kata lagi, yuk?",
        "Kamu sudah hebat hari ini!",
        "我們一起加油！ Kita berjuang bareng!",
        "Minum air dulu, lalu lanjut belajar!",
    )

    private val POINT_LINES = listOf(
        "Kata ini, nih! 👉",
        "Coba ucapkan: %s",
        "Ketuk hanzinya buat dengar suaranya!",
        "Yuk hafalkan yang ini!",
        "小步小步 — selangkah demi selangkah!",
        "Ketuk aku kalau mau semangat!",
    )

    private const val MOOD_TTL = 15 * 60 * 1000L

    data class Pose(val mood: Mood, val line: String)

    fun pose(word: Word, flashcard: Boolean, revealed: Boolean, savedMood: String?, savedLine: String?, savedAt: Long?): Pose {
        val now = System.currentTimeMillis()
        if (savedMood != null && savedAt != null && now - savedAt < MOOD_TTL) {
            val m = runCatching { Mood.valueOf(savedMood) }.getOrNull()
            if (m != null) return Pose(m, savedLine ?: "")
        }
        val hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY)
        if (hour >= 23 || hour < 5) return Pose(Mood.SLEEPY, "Sudah malam… satu kata lagi, lalu tidur ya 💤")
        if (flashcard && !revealed) return Pose(Mood.THINK, "Hayo, artinya apa?")
        val line = POINT_LINES[Math.floorMod(word.index, POINT_LINES.size)]
        return Pose(Mood.POINT, if (line.contains("%s")) line.format(word.pinyin) else line)
    }
}
