package id.xiaobu.widget.alarm

import id.xiaobu.widget.data.MeaningLang
import id.xiaobu.widget.data.SentenceBank
import id.xiaobu.widget.data.XiaobuData
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.util.Calendar
import java.util.TimeZone
import kotlin.random.Random

class QuizEngineTest {
    private val data = XiaobuData.parse(File("src/main/assets/xiaobu.json").readText())
    private val sentences = SentenceBank.parse(File("src/main/assets/kalimat.json").readText())

    @Test
    fun dataLoads() {
        assertTrue(data.words.size > 5000)
        assertTrue(sentences.size > 5000)
        sentences.take(500).forEach { s -> assertTrue(s.zh.contains(data.words[s.word].hanzi)) }
    }

    @Test
    fun generatesValidQuestionsOfEveryType() {
        for (type in QType.entries) {
            for (lang in listOf(MeaningLang.ID, MeaningLang.EN)) {
                val engine = QuizEngine(data.words, sentences, setOf(0, 1, 2, 3), setOf(type), lang, Random(42))
                repeat(300) {
                    val q = engine.next()
                    assertEquals("4 pilihan ($type)", 4, q.options.size)
                    assertEquals("pilihan unik ($type): ${q.options}", 4, q.options.toSet().size)
                    assertTrue(q.correct in 0..3)
                    q.options.forEach { assertTrue("pilihan kosong ($type)", it.isNotBlank()) }
                    when (q.type) {
                        QType.MEANING -> {
                            assertEquals(q.word.hanzi, q.prompt)
                            assertEquals(engine.meaning(q.word), q.options[q.correct])
                        }
                        QType.HANZI -> assertEquals(q.word.hanzi, q.options[q.correct])
                        QType.PINYIN -> assertEquals(q.word.pinyin, q.options[q.correct])
                        QType.BLANK -> {
                            assertEquals(q.word.hanzi, q.options[q.correct])
                            assertTrue(q.prompt.contains("＿"))
                            assertTrue(q.hint!!.isNotBlank())
                        }
                        QType.SENTENCE -> assertTrue(q.promptPinyin!!.isNotBlank())
                    }
                }
            }
        }
    }

    @Test
    fun mixedTypesAndLevelsWork() {
        for (lv in 0..6) {
            val engine = QuizEngine(data.words, sentences, setOf(lv), QType.entries.toSet(), MeaningLang.ID, Random(lv))
            repeat(100) { assertEquals(4, engine.next().options.size) }
        }
    }

    @Test
    fun pinyinToneMarks() {
        assertEquals("hǎo", Pinyin.withTone("hao", 3))
        assertEquals("wò", Pinyin.withTone("wǒ", 4))
        assertEquals("lüè", Pinyin.withTone("lüe", 4))
        assertEquals("xiú", Pinyin.withTone("xiu", 2))
        assertEquals("guī", Pinyin.withTone("gui", 1))
        assertEquals("gōu", Pinyin.withTone("gou", 1))
        assertEquals("Tài", Pinyin.withTone("Tái", 4))
        assertEquals("men", Pinyin.withTone("mén", 5))
        assertEquals(3, Pinyin.toneOf("hǎo"))
        assertEquals(5, Pinyin.toneOf("men"))
        assertEquals(4, Pinyin.toneOf("lüè"))
    }

    @Test
    fun nextTriggerTime() {
        val tz = TimeZone.getTimeZone("Asia/Jakarta")
        fun at(y: Int, mo: Int, d: Int, h: Int, mi: Int) = Calendar.getInstance(tz).apply { clear(); set(y, mo - 1, d, h, mi, 0) }.timeInMillis
        // Senin 7 Des 2026, 05:00 → alarm 06:00 sekali → hari ini 06:00
        val mon5 = at(2026, 12, 7, 5, 0)
        assertEquals(at(2026, 12, 7, 6, 0), Alarm.nextTrigger(Alarm(1, 6, 0), mon5, tz))
        // sudah lewat → besok
        assertEquals(at(2026, 12, 8, 6, 0), Alarm.nextTrigger(Alarm(1, 6, 0), at(2026, 12, 7, 6, 0), tz))
        // hanya Sabtu → Sabtu 12 Des
        assertEquals(at(2026, 12, 12, 6, 0), Alarm.nextTrigger(Alarm(1, 6, 0, days = setOf(Calendar.SATURDAY)), mon5, tz))
        // Senin–Jumat, Jumat 23:00 → Senin
        val fri23 = at(2026, 12, 11, 23, 0)
        val weekdays = setOf(Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY)
        assertEquals(at(2026, 12, 14, 6, 0), Alarm.nextTrigger(Alarm(1, 6, 0, days = weekdays), fri23, tz))
        assertNotEquals(0L, Alarm.nextTrigger(Alarm(1, 23, 59), mon5, tz))
    }
}
