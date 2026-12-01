package id.xiaobu.widget.data

import android.content.Context
import org.json.JSONObject

data class Level(val name: String, val en: String, val cefr: String, val nick: String, val emoji: String)

data class Category(val key: String, val id: String, val en: String, val emoji: String)

data class CharHint(val char: String, val meaning: String, val story: String)

data class Word(
    val index: Int,
    val hanzi: String,
    val syllables: List<String>,
    val tones: String,
    val meanId: String,
    val meanEn: String,
    val level: Int,
    val cat: Int,
) {
    /** Kunci tetap untuk menyimpan "sudah hafal" walau urutan data berubah. */
    val key: String get() = hanzi + "|" + syllables.joinToString("")
    val pinyin: String get() = syllables.joinToString(" ")
    fun tone(i: Int): Int = tones.getOrNull(i)?.digitToIntOrNull()?.takeIf { it in 1..5 } ?: 5
    val chars: List<String>
        get() = hanzi.codePoints().toArray().map { String(Character.toChars(it)) }
}

/** Kosakata Xiaobu (diekspor dari repo mawuA2gais ke assets/xiaobu.json). */
class XiaobuData(
    val levels: List<Level>,
    val categories: List<Category>,
    val words: List<Word>,
    private val hints: Map<String, CharHint>,
) {
    fun level(w: Word): Level? = levels.getOrNull(w.level)
    fun category(w: Word): Category? = categories.getOrNull(w.cat)
    fun countInLevel(level: Int): Int = words.count { it.level == level }

    /** Arti & cerita pengingat per huruf, hanya untuk kata yang lebih dari satu huruf atau punya cerita. */
    fun hintsFor(w: Word): List<CharHint> = w.chars.distinct().mapNotNull { hints[it] }

    companion object {
        @Volatile
        private var cache: XiaobuData? = null

        fun get(context: Context): XiaobuData =
            cache ?: synchronized(this) {
                cache ?: load(context.applicationContext).also { cache = it }
            }

        private fun load(context: Context): XiaobuData {
            val text = context.assets.open("xiaobu.json").bufferedReader(Charsets.UTF_8).use { it.readText() }
            val root = JSONObject(text)

            val lv = root.getJSONArray("levels")
            val levels = (0 until lv.length()).map { i ->
                val a = lv.getJSONArray(i)
                Level(a.getString(0), a.getString(1), a.getString(2), a.getString(3), a.getString(4))
            }

            val cs = root.getJSONArray("cats")
            val cats = (0 until cs.length()).map { i ->
                val a = cs.getJSONArray(i)
                Category(a.getString(0), a.getString(1), a.getString(2), a.getString(3))
            }

            val ws = root.getJSONArray("words")
            val words = ArrayList<Word>(ws.length())
            for (i in 0 until ws.length()) {
                val a = ws.getJSONArray(i)
                words += Word(
                    index = i,
                    hanzi = a.getString(0),
                    syllables = a.getString(1).split(' ').filter { it.isNotBlank() },
                    tones = a.getString(2),
                    meanId = a.getString(3),
                    meanEn = a.getString(4),
                    level = a.getInt(5),
                    cat = a.getInt(6),
                )
            }

            val ch = root.getJSONObject("chars")
            val hints = HashMap<String, CharHint>(ch.length())
            ch.keys().forEach { k ->
                val a = ch.getJSONArray(k)
                hints[k] = CharHint(k, a.getString(0), a.optString(1, ""))
            }
            return XiaobuData(levels, cats, words, hints)
        }
    }
}
