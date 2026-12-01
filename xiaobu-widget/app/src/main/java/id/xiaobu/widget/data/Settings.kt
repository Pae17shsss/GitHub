package id.xiaobu.widget.data

import android.content.Context

enum class MeaningLang(val label: String) {
    ID("Indonesia"),
    EN("English"),
    BOTH("Keduanya"),
}

enum class WidgetTheme(val label: String) {
    SYSTEM("Ikuti sistem"),
    GLASS_LIGHT("Kaca terang"),
    GLASS_DARK("Kaca gelap"),
    SAKURA("Sakura"),
    NIGHT("Malam"),
}

/** Pilihan pergantian kata otomatis, dalam menit (0 = tidak otomatis). */
val ROTATE_OPTIONS = listOf(0 to "Manual", 15 to "15 mnt", 30 to "30 mnt", 60 to "1 jam", 180 to "3 jam", 720 to "12 jam", 1440 to "Harian")

data class Settings(
    val levels: Set<Int> = setOf(0, 1, 2, 3),
    val lang: MeaningLang = MeaningLang.ID,
    val flashcard: Boolean = false,
    val rotateMinutes: Int = 60,
    val theme: WidgetTheme = WidgetTheme.SYSTEM,
    /** Kepekatan latar kartu 0–100. 0 = transparan penuh. */
    val opacity: Int = 45,
    val mascot: Boolean = true,
    val charHints: Boolean = true,
    val known: Set<String> = emptySet(),
) {
    companion object {
        private const val FILE = "xiaobu_settings"

        fun read(context: Context): Settings {
            val p = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)
            val d = Settings()
            return Settings(
                levels = p.getStringSet("levels", null)?.mapNotNull { it.toIntOrNull() }?.toSet()?.takeIf { it.isNotEmpty() } ?: d.levels,
                lang = runCatching { MeaningLang.valueOf(p.getString("lang", d.lang.name)!!) }.getOrDefault(d.lang),
                flashcard = p.getBoolean("flashcard", d.flashcard),
                rotateMinutes = p.getInt("rotate", d.rotateMinutes),
                theme = runCatching { WidgetTheme.valueOf(p.getString("theme", d.theme.name)!!) }.getOrDefault(d.theme),
                opacity = p.getInt("opacity", d.opacity).coerceIn(0, 100),
                mascot = p.getBoolean("mascot", d.mascot),
                charHints = p.getBoolean("charHints", d.charHints),
                known = p.getStringSet("known", null)?.toSet() ?: emptySet(),
            )
        }

        fun write(context: Context, s: Settings) {
            context.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit()
                .putStringSet("levels", s.levels.map { it.toString() }.toSet())
                .putString("lang", s.lang.name)
                .putBoolean("flashcard", s.flashcard)
                .putInt("rotate", s.rotateMinutes)
                .putString("theme", s.theme.name)
                .putInt("opacity", s.opacity)
                .putBoolean("mascot", s.mascot)
                .putBoolean("charHints", s.charHints)
                .putStringSet("known", s.known)
                .apply()
        }
    }
}

object Picker {
    /** Kata yang boleh tampil: sesuai level pilihan dan belum ditandai hafal. */
    fun pool(data: XiaobuData, s: Settings): List<Word> {
        val inLevel = data.words.filter { it.level in s.levels }
        val fresh = inLevel.filter { it.key !in s.known }
        return fresh.ifEmpty { inLevel.ifEmpty { data.words } }
    }

    fun random(data: XiaobuData, s: Settings, exclude: Int = -1): Word {
        val p = pool(data, s)
        if (p.size == 1) return p[0]
        var w: Word
        do { w = p.random() } while (w.index == exclude)
        return w
    }

    /** Pilihan tetap (tanpa acak) untuk widget yang belum punya kata. */
    fun seeded(data: XiaobuData, s: Settings, seed: Int): Word {
        val p = pool(data, s)
        val slot = (System.currentTimeMillis() / 3_600_000L).toInt()
        return p[Math.floorMod(seed * 7919 + slot, p.size)]
    }
}
