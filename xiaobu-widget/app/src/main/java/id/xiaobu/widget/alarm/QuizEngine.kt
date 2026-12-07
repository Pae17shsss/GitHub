package id.xiaobu.widget.alarm

import id.xiaobu.widget.data.MeaningLang
import id.xiaobu.widget.data.Sentence
import id.xiaobu.widget.data.Word
import kotlin.random.Random

enum class QType(val label: String, val emoji: String) {
    MEANING("Arti kata", "📖"),
    HANZI("Pilih hanzi", "🀄"),
    PINYIN("Pinyin & nada", "🎵"),
    SENTENCE("Arti kalimat", "💬"),
    BLANK("Lengkapi kalimat", "✏️"),
}

/** Cara menampilkan pilihan jawaban. */
enum class OptionStyle { TEXT, HANZI, PINYIN }

data class Question(
    val type: QType,
    /** Instruksi singkat, mis. "Apa arti kata ini?" */
    val ask: String,
    /** Isi utama soal (hanzi, arti, atau kalimat). */
    val prompt: String,
    val promptIsHanzi: Boolean,
    /** Pinyin pendamping soal (boleh disembunyikan). */
    val promptPinyin: String?,
    /** Petunjuk tambahan, mis. terjemahan untuk soal isian. */
    val hint: String?,
    val options: List<String>,
    val style: OptionStyle,
    val correct: Int,
    val word: Word,
    /** Penjelasan setelah menjawab. */
    val explain: String,
)

/**
 * Pembuat soal alarm dari kosakata & kalimat Xiaobu.
 * Murni Kotlin (tanpa Android), jadi bisa diuji dengan unit test.
 */
class QuizEngine(
    private val words: List<Word>,
    sentences: List<Sentence>,
    levels: Set<Int>,
    types: Set<QType>,
    private val lang: MeaningLang,
    private val rnd: Random = Random.Default,
) {
    private val pool: List<Word> = words.filter { it.level in levels && meaning(it).isNotBlank() }.ifEmpty { words }
    private val byLevel: Map<Int, List<Word>> = pool.groupBy { it.level }
    private val sentPool: List<Sentence> = sentences.filter { s -> words.getOrNull(s.word)?.level in levels }
        .ifEmpty { sentences.filter { words.getOrNull(it.word) != null } }
    private val types: List<QType> = types.ifEmpty { QType.entries.toSet() }
        .filter { (it != QType.SENTENCE && it != QType.BLANK) || sentPool.size >= 8 }
        .ifEmpty { listOf(QType.MEANING, QType.HANZI, QType.PINYIN) }
    private val usedWords = HashSet<Int>()
    private val usedSentences = HashSet<String>()
    private var lastType: QType? = null

    fun meaning(w: Word): String = if (lang == MeaningLang.EN) w.meanEn else w.meanId
    private fun meaning(s: Sentence): String = if (lang == MeaningLang.EN) s.en else s.id

    fun next(): Question {
        repeat(30) {
            var t = types.random(rnd)
            if (t == lastType && types.size > 1) t = types.random(rnd)
            val q = when (t) {
                QType.MEANING -> meaningQ()
                QType.HANZI -> hanziQ()
                QType.PINYIN -> pinyinQ()
                QType.SENTENCE -> sentenceQ()
                QType.BLANK -> blankQ()
            }
            if (q != null) {
                lastType = t
                return q
            }
        }
        return meaningQ() ?: error("Tidak bisa membuat soal")
    }

    /* ---------- pemilihan ---------- */

    private fun pickWord(filter: (Word) -> Boolean = { true }): Word? {
        if (usedWords.size > pool.size * 0.8) usedWords.clear()
        repeat(40) {
            val w = pool.random(rnd)
            if (w.index !in usedWords && filter(w)) {
                usedWords += w.index
                return w
            }
        }
        return pool.filter(filter).randomOrNull(rnd)
    }

    /** Kata pengecoh: utamakan level yang sama, lalu level lain. */
    private fun distractors(target: Word, n: Int, accept: (Word) -> Boolean): List<Word> {
        val out = ArrayList<Word>()
        val seenKey = HashSet<String>()
        fun tryFrom(list: List<Word>, tries: Int) {
            repeat(tries) {
                if (out.size >= n || list.isEmpty()) return
                val w = list.random(rnd)
                if (w.index != target.index && accept(w) && seenKey.add(w.hanzi + "|" + meaning(w).lowercase())) out += w
            }
        }
        tryFrom(byLevel[target.level].orEmpty(), 60)
        tryFrom(pool, 120)
        tryFrom(words, 200)
        return out
    }

    private fun normalize(s: String) = s.lowercase().trim()

    private fun <T> shuffleWithCorrect(correct: T, others: List<T>): Pair<List<T>, Int> {
        val all = (others + correct).shuffled(rnd)
        return all to all.indexOf(correct)
    }

    private fun explainWord(w: Word) = "${w.hanzi} · ${w.pinyin} · ${meaning(w)}"

    /* ---------- jenis soal ---------- */

    private fun meaningQ(): Question? {
        val w = pickWord() ?: return null
        val m = normalize(meaning(w))
        val ds = distractors(w, 3) { normalize(meaning(it)) != m && it.hanzi != w.hanzi }
        if (ds.size < 3) return null
        val (opts, c) = shuffleWithCorrect(meaning(w), ds.map { meaning(it) })
        return Question(QType.MEANING, "Apa arti kata ini?", w.hanzi, true, null, null, opts, OptionStyle.TEXT, c, w, explainWord(w))
    }

    private fun hanziQ(): Question? {
        val w = pickWord() ?: return null
        val n = w.chars.size
        val m = normalize(meaning(w))
        val ds = distractors(w, 3) { it.chars.size == n && it.hanzi != w.hanzi && normalize(meaning(it)) != m }
            .ifEmpty { return null }
        val more = if (ds.size < 3) distractors(w, 3 - ds.size) { it.hanzi != w.hanzi && it !in ds && normalize(meaning(it)) != m } else emptyList()
        val all = (ds + more).take(3)
        if (all.size < 3) return null
        val (opts, c) = shuffleWithCorrect(w.hanzi, all.map { it.hanzi })
        return Question(QType.HANZI, "Hanzi mana yang artinya…", meaning(w), false, null, null, opts, OptionStyle.HANZI, c, w, explainWord(w))
    }

    private fun pinyinQ(): Question? {
        val w = pickWord { it.syllables.isNotEmpty() && it.syllables.size <= 4 } ?: return null
        val correct = w.pinyin
        val variants = LinkedHashSet<String>()
        repeat(40) {
            if (variants.size >= 3) return@repeat
            val tones = w.syllables.indices.map { w.tone(it) }.toMutableList()
            val changes = if (w.syllables.size >= 2 && rnd.nextBoolean()) 2 else 1
            repeat(changes) {
                val i = rnd.nextInt(w.syllables.size)
                tones[i] = ((1..4).filter { it != tones[i] }).random(rnd)
            }
            val v = w.syllables.mapIndexed { i, s -> Pinyin.withTone(s, tones[i]) }.joinToString(" ")
            if (v != correct) variants += v
        }
        // cadangan: pinyin kata lain dengan jumlah suku kata sama
        if (variants.size < 3) {
            distractors(w, 6) { it.syllables.size == w.syllables.size && it.pinyin != correct }
                .forEach { if (variants.size < 3) variants += it.pinyin }
        }
        if (variants.size < 3) return null
        val (opts, c) = shuffleWithCorrect(correct, variants.take(3))
        return Question(QType.PINYIN, "Pinyin & nada yang benar?", w.hanzi, true, null, meaning(w), opts, OptionStyle.PINYIN, c, w, explainWord(w))
    }

    private fun pickSentence(): Sentence? {
        if (sentPool.isEmpty()) return null
        if (usedSentences.size > sentPool.size * 0.8) usedSentences.clear()
        repeat(40) {
            val s = sentPool.random(rnd)
            if (usedSentences.add(s.zh)) return s
        }
        return sentPool.random(rnd)
    }

    private fun sentenceQ(): Question? {
        val s = pickSentence() ?: return null
        val w = words.getOrNull(s.word) ?: return null
        val mine = normalize(meaning(s))
        val len = s.zh.length
        val others = LinkedHashSet<String>()
        repeat(200) {
            if (others.size >= 3) return@repeat
            val o = sentPool.random(rnd)
            if (o.zh != s.zh && normalize(meaning(o)) != mine && kotlin.math.abs(o.zh.length - len) <= 6) others += meaning(o)
        }
        if (others.size < 3) return null
        val (opts, c) = shuffleWithCorrect(meaning(s), others.toList())
        return Question(QType.SENTENCE, "Apa arti kalimat ini?", s.zh, true, s.py, null, opts, OptionStyle.TEXT, c, w,
            "${s.zh}\n${s.py}\n${meaning(s)}")
    }

    private fun blankQ(): Question? {
        val s = pickSentence() ?: return null
        val w = words.getOrNull(s.word) ?: return null
        if (!s.zh.contains(w.hanzi)) return null
        val n = w.chars.size
        val ds = distractors(w, 3) { it.chars.size == n && it.hanzi != w.hanzi && !s.zh.contains(it.hanzi) && normalize(meaning(it)) != normalize(meaning(w)) }
        if (ds.size < 3) return null
        val (opts, c) = shuffleWithCorrect(w.hanzi, ds.map { it.hanzi })
        val blank = "＿".repeat(n.coerceIn(1, 4))
        return Question(QType.BLANK, "Lengkapi kalimat ini", s.zh.replaceFirst(w.hanzi, blank), true, null, meaning(s), opts, OptionStyle.HANZI, c, w,
            "${s.zh}\n${s.py}\n${meaning(s)}")
    }
}

/** Utilitas tanda nada pinyin. */
object Pinyin {
    private const val VOWELS = "aeiouüAEIOUÜ"
    private val MARKS: Map<Char, String> = mapOf(
        'a' to "āáǎà", 'e' to "ēéěè", 'i' to "īíǐì", 'o' to "ōóǒò", 'u' to "ūúǔù", 'ü' to "ǖǘǚǜ",
        'A' to "ĀÁǍÀ", 'E' to "ĒÉĚÈ", 'I' to "ĪÍǏÌ", 'O' to "ŌÓǑÒ", 'U' to "ŪÚǓÙ", 'Ü' to "ǕǗǙǛ",
    )
    private val BASE: Map<Char, Char> = buildMap {
        MARKS.forEach { (base, marks) -> marks.forEach { put(it, base) } }
    }

    /** Nada sebuah suku kata bertanda (1–4), atau 5 kalau tanpa tanda. */
    fun toneOf(syllable: String): Int {
        for (ch in syllable) {
            val base = BASE[ch] ?: continue
            return MARKS.getValue(base).indexOf(ch) + 1
        }
        return 5
    }

    /** Hapus tanda nada: "hǎo" → "hao". */
    fun strip(s: String): String = s.map { BASE[it] ?: it }.joinToString("")

    /** Pasang nada (1–4; 5 = tanpa tanda) pada satu suku kata, mengikuti aturan penempatan tanda pinyin. */
    fun withTone(syllable: String, tone: Int): String {
        val base = strip(syllable)
        if (tone !in 1..4) return base
        val lower = base.lowercase()
        val idx = when {
            lower.contains('a') -> lower.indexOf('a')
            lower.contains('e') -> lower.indexOf('e')
            lower.contains("ou") -> lower.indexOf("ou")
            else -> base.indexOfLast { it in VOWELS }
        }
        if (idx < 0) return base
        val ch = base[idx]
        val marks = MARKS[ch] ?: return base
        return base.substring(0, idx) + marks[tone - 1] + base.substring(idx + 1)
    }
}
