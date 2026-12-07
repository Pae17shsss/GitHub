package id.xiaobu.widget.alarm

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import id.xiaobu.widget.data.SentenceBank
import id.xiaobu.widget.data.XiaobuData
import kotlin.random.Random

/**
 * Status kuis yang sedang berjalan. Disimpan di luar Activity supaya progres tidak hilang
 * kalau layar diputar, dikunci, atau pengguna mencoba keluar lalu dibawa kembali.
 */
object QuizSession {
    var alarm by mutableStateOf<Alarm?>(null)
        private set
    var test by mutableStateOf(false)
        private set
    var question by mutableStateOf<Question?>(null)
        private set
    var correct by mutableIntStateOf(0)
        private set
    var wrong by mutableIntStateOf(0)
        private set
    /** Jawaban yang dipilih untuk soal sekarang (null = belum menjawab). */
    var picked by mutableStateOf<Int?>(null)
        private set
    var startedAt by mutableLongStateOf(0L)
        private set
    var streak by mutableIntStateOf(0)
        private set

    /** Apakah layar kuis sedang tampil di depan (dipakai layanan alarm). */
    @Volatile
    var visible: Boolean = false

    private var engine: QuizEngine? = null

    val required: Int get() = alarm?.questions ?: 10
    val active: Boolean get() = alarm != null
    val done: Boolean get() = alarm != null && correct >= required

    fun begin(context: Context, a: Alarm, isTest: Boolean) {
        val data = XiaobuData.get(context)
        engine = QuizEngine(data.words, SentenceBank.get(context), a.levels, a.types, a.lang, Random(System.nanoTime()))
        alarm = a
        test = isTest
        correct = 0
        wrong = 0
        streak = 0
        picked = null
        startedAt = System.currentTimeMillis()
        question = engine!!.next()
    }

    /** Mengembalikan true kalau benar. */
    fun answer(index: Int): Boolean {
        val q = question ?: return false
        if (picked != null) return false
        picked = index
        val ok = index == q.correct
        if (ok) {
            correct++
            streak++
        } else {
            wrong++
            streak = 0
        }
        return ok
    }

    fun next() {
        if (done) return
        picked = null
        question = engine?.next()
    }

    fun end() {
        alarm = null
        question = null
        engine = null
        picked = null
    }
}
