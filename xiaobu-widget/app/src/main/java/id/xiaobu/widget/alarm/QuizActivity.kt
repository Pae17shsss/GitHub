package id.xiaobu.widget.alarm

import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import id.xiaobu.widget.R
import id.xiaobu.widget.data.Mood
import id.xiaobu.widget.ui.XB
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.random.Random

/** Layar kuis yang muncul di atas layar kunci saat alarm berbunyi. */
class QuizActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true)
            setTurnScreenOn(true)
        } else {
            @Suppress("DEPRECATION")
            window.addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON)
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (QuizSession.active) toast("Jawab soalnya dulu, baru alarm berhenti 😼") else finish()
            }
        })

        if (!QuizSession.active && savedInstanceState == null) {
            finish()
            return
        }
        setContent { QuizScreen(onFinish = { finish() }) }
    }

    private fun toast(t: String) = Toast.makeText(this, t, Toast.LENGTH_SHORT).show()

    override fun onResume() {
        super.onResume()
        QuizSession.visible = true
    }

    override fun onPause() {
        QuizSession.visible = false
        super.onPause()
    }

    /** Tombol volume tidak bisa mengecilkan alarm selama kuis. */
    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (QuizSession.active) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_VOLUME_DOWN, KeyEvent.KEYCODE_VOLUME_UP, KeyEvent.KEYCODE_VOLUME_MUTE -> {
                    if (event.action == KeyEvent.ACTION_DOWN && event.repeatCount == 0) toast("Volume terkunci sampai soal selesai 🔊")
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }
}

/* ======================= warna ======================= */

private val Ink = Color(0xFF2F2A45)
private val Good = Color(0xFF2FB385)
private val Bad = Color(0xFFEC6B80)
private val TonesOnLight = XB.lightTones

private fun sky(p: Float): Brush {
    val top = lerp(Color(0xFF0F0B2A), Color(0xFF4A86E8), p)
    val mid = lerp(Color(0xFF2B2163), Color(0xFFF2A0B8), p)
    val bottom = lerp(Color(0xFF5B3F8A), Color(0xFFFFD08A), p)
    return Brush.verticalGradient(listOf(top, mid, bottom))
}

/* ======================= layar ======================= */

private data class Result(val correct: Int, val wrong: Int, val seconds: Long)

@Composable
private fun QuizScreen(onFinish: () -> Unit) {
    val ctx = LocalContext.current
    var resultCorrect by rememberSaveable { mutableStateOf(-1) }
    var resultWrong by rememberSaveable { mutableStateOf(0) }
    var resultSeconds by rememberSaveable { mutableStateOf(0L) }

    val done = QuizSession.done
    LaunchedEffect(done) {
        if (done && resultCorrect < 0) {
            resultCorrect = QuizSession.correct
            resultWrong = QuizSession.wrong
            resultSeconds = (System.currentTimeMillis() - QuizSession.startedAt) / 1000
            delay(700)
            AlarmService.dismiss(ctx)
        }
    }
    // dibuka tanpa alarm (mis. notifikasi lama) → tutup
    LaunchedEffect(Unit) { if (!QuizSession.active && resultCorrect < 0) onFinish() }

    val required = QuizSession.required.coerceAtLeast(1)
    val progress by animateFloatAsState(
        if (resultCorrect >= 0) 1f else QuizSession.correct.toFloat() / required,
        tween(900), label = "sky",
    )

    Box(Modifier.fillMaxSize().background(sky(progress))) {
        Stars(alpha = (1f - progress * 1.6f).coerceIn(0f, 1f))
        if (resultCorrect >= 0) {
            DoneScreen(Result(resultCorrect, resultWrong, resultSeconds), onFinish)
        } else {
            QuizBody(onStopTest = {
                AlarmService.dismiss(ctx)
                onFinish()
            })
        }
    }
}

@Composable
private fun Stars(alpha: Float) {
    if (alpha <= 0f) return
    val stars = remember { List(42) { Triple(Random.nextFloat(), Random.nextFloat() * 0.6f, 0.6f + Random.nextFloat() * 1.8f) } }
    Canvas(Modifier.fillMaxSize().alpha(alpha)) {
        stars.forEach { (x, y, r) -> drawCircle(Color.White.copy(alpha = 0.75f), radius = r.dp.toPx(), center = Offset(x * size.width, y * size.height)) }
    }
}

@Composable
private fun QuizBody(onStopTest: () -> Unit) {
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { now = System.currentTimeMillis(); delay(1000) } }

    BoxWithConstraints(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing)) {
        val w = maxWidth
        val h = maxHeight
        val wide = w >= 600.dp && w > h
        if (wide) {
            Row(Modifier.fillMaxSize().padding(24.dp), horizontalArrangement = Arrangement.spacedBy(28.dp)) {
                Column(Modifier.weight(0.42f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    TopBar(onStopTest)
                    Clock(now, big = true)
                    ProgressSegments()
                    HacimiTalk(size = 120.dp)
                }
                Column(Modifier.weight(0.58f).fillMaxHeight().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                    QuestionArea(w * 0.58f)
                }
            }
        } else {
            val compactH = h < 700.dp
            Column(
                Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(if (compactH) 10.dp else 14.dp),
            ) {
                TopBar(onStopTest)
                Clock(now, big = !compactH)
                ProgressSegments()
                HacimiTalk(size = if (compactH) 76.dp else 92.dp)
                QuestionArea(w)
            }
        }
    }
}

@Composable
private fun TopBar(onStopTest: () -> Unit) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
        Pill("⏰ ${QuizSession.alarm?.label?.ifBlank { null } ?: "Alarm Xiaobu"}")
        if (QuizSession.test) {
            Spacer(Modifier.size(8.dp))
            Pill("MODE UJI", bg = Color(0xFFFFD27A), fg = Ink)
        }
        Spacer(Modifier.weight(1f))
        if (QuizSession.test) {
            Text(
                "Hentikan uji",
                color = Color.White,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
                modifier = Modifier.clip(RoundedCornerShape(50)).clickable(onClick = onStopTest).padding(horizontal = 12.dp, vertical = 6.dp),
            )
        }
    }
}

@Composable
private fun Pill(text: String, bg: Color = Color.White.copy(alpha = 0.16f), fg: Color = Color.White) {
    Text(
        text, color = fg, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1,
        modifier = Modifier.clip(RoundedCornerShape(50)).background(bg).padding(horizontal = 12.dp, vertical = 5.dp),
    )
}

@Composable
private fun Clock(now: Long, big: Boolean) {
    val time = remember(now / 1000) { SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(now)) }
    val date = remember(now / 60000) { SimpleDateFormat("EEEE, d MMMM", Locale("id", "ID")).format(Date(now)) }
    Column {
        Text(time, color = Color.White, fontSize = if (big) 76.sp else 56.sp, fontWeight = FontWeight.Black, lineHeight = if (big) 80.sp else 60.sp)
        Text(date, color = Color.White.copy(alpha = 0.8f), fontSize = 16.sp, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun ProgressSegments() {
    val req = QuizSession.required
    val c = QuizSession.correct
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(verticalAlignment = Alignment.Bottom) {
            Text("$c", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Black)
            Text(" / $req benar", color = Color.White.copy(alpha = 0.85f), fontSize = 16.sp, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(bottom = 4.dp))
            Spacer(Modifier.weight(1f))
            if (QuizSession.wrong > 0) Text("✗ ${QuizSession.wrong}", color = Color.White.copy(alpha = 0.75f), fontSize = 14.sp, modifier = Modifier.padding(bottom = 5.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(5.dp), modifier = Modifier.fillMaxWidth()) {
            repeat(req.coerceAtMost(30)) { i ->
                val filled = i < c
                val col by animateColorAsState(if (filled) Color.White else Color.White.copy(alpha = 0.22f), tween(400), label = "seg")
                Box(Modifier.weight(1f).height(8.dp).clip(RoundedCornerShape(50)).background(col))
            }
        }
    }
}

private val CORRECT_LINES = listOf("對！ Benar!", "很好！ Hebat!", "太棒了！ Mantap!", "Nah gitu! 加油！")

@Composable
private fun HacimiTalk(size: Dp) {
    val q = QuizSession.question
    val picked = QuizSession.picked
    val ok = picked != null && q != null && picked == q.correct
    val left = QuizSession.required - QuizSession.correct
    val (mood, line) = when {
        picked != null && ok && QuizSession.streak >= 3 -> Mood.WOW to "${QuizSession.streak} benar berturut-turut! 🔥"
        picked != null && ok -> Mood.JOY to CORRECT_LINES[(QuizSession.correct + QuizSession.wrong) % CORRECT_LINES.size]
        picked != null -> Mood.OOPS to "Hampir! Soalnya ditambah satu ya 😼"
        QuizSession.correct == 0 && QuizSession.wrong == 0 -> Mood.SLEEPY to "起床！ Bangun! Jawab ${QuizSession.required} soal dulu ya ☀️"
        left <= 2 -> Mood.WAVE to "Tinggal $left lagi! Hampir bebas!"
        else -> Mood.THINK to "Masih $left soal lagi. Fokus~"
    }
    Row(verticalAlignment = Alignment.CenterVertically) {
        Image(painterResource(mood.drawable), contentDescription = "Hacimi", modifier = Modifier.size(size))
        Spacer(Modifier.size(6.dp))
        Text(
            line, color = Ink, fontSize = 15.sp, fontWeight = FontWeight.SemiBold,
            modifier = Modifier.clip(RoundedCornerShape(18.dp)).background(Color.White.copy(alpha = 0.95f)).padding(horizontal = 14.dp, vertical = 10.dp),
        )
    }
}

@Composable
private fun QuestionArea(width: Dp) {
    val q = QuizSession.question ?: return
    AnimatedContent(
        targetState = q,
        transitionSpec = { (slideInHorizontally { it / 3 } + fadeIn()) togetherWith (slideOutHorizontally { -it / 3 } + fadeOut()) },
        label = "question",
    ) { question ->
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            QuestionCard(question, width)
            Options(question, width)
            Feedback(question)
        }
    }
}

@Composable
private fun QuestionCard(q: Question, width: Dp) {
    var showPinyin by remember(q) { mutableStateOf(false) }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp)).background(Color.White.copy(alpha = 0.14f))
            .border(1.dp, Color.White.copy(alpha = 0.25f), RoundedCornerShape(28.dp)).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Pill("${q.type.emoji} ${q.type.label}")
            Spacer(Modifier.weight(1f))
            if (q.promptPinyin != null) {
                Text(
                    if (showPinyin) "Sembunyikan pinyin" else "Lihat pinyin",
                    color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.clip(RoundedCornerShape(50)).clickable { showPinyin = !showPinyin }.padding(horizontal = 10.dp, vertical = 4.dp),
                )
            }
        }
        Text(q.ask, color = Color.White.copy(alpha = 0.85f), fontSize = 16.sp, fontWeight = FontWeight.Medium)
        val len = q.prompt.length
        val hzSize = when {
            !q.promptIsHanzi -> 26
            len <= 2 -> (width.value * 0.2f).coerceIn(56f, 96f).toInt()
            len <= 4 -> (width.value * 0.14f).coerceIn(44f, 72f).toInt()
            len <= 10 -> 34
            else -> 28
        }
        Text(
            q.prompt,
            color = Color.White,
            fontSize = hzSize.sp,
            lineHeight = (hzSize * 1.25f).sp,
            fontWeight = FontWeight.Bold,
            fontFamily = if (q.promptIsHanzi) FontFamily.Serif else FontFamily.Default,
        )
        if (showPinyin && q.promptPinyin != null) Text(q.promptPinyin, color = Color.White.copy(alpha = 0.85f), fontSize = 17.sp)
        if (q.hint != null) Text("“${q.hint}”", color = Color.White.copy(alpha = 0.8f), fontSize = 15.sp)
    }
}

@Composable
private fun Options(q: Question, width: Dp) {
    val haptic = LocalHapticFeedback.current
    val picked = QuizSession.picked
    val grid = q.style == OptionStyle.HANZI && width >= 300.dp
    val onPick: (Int) -> Unit = { i ->
        if (QuizSession.picked == null) {
            val ok = QuizSession.answer(i)
            haptic.performHapticFeedback(if (ok) HapticFeedbackType.TextHandleMove else HapticFeedbackType.LongPress)
        }
    }
    if (grid) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            q.options.chunked(2).forEachIndexed { r, row ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    row.forEachIndexed { c, text ->
                        val i = r * 2 + c
                        OptionButton(text, q, i, picked, Modifier.weight(1f), onPick)
                    }
                }
            }
        }
    } else {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            q.options.forEachIndexed { i, text -> OptionButton(text, q, i, picked, Modifier.fillMaxWidth(), onPick) }
        }
    }
}

@Composable
private fun OptionButton(text: String, q: Question, i: Int, picked: Int?, modifier: Modifier, onPick: (Int) -> Unit) {
    val isCorrect = i == q.correct
    val target = when {
        picked == null -> Color.White.copy(alpha = 0.96f)
        isCorrect -> Good
        i == picked -> Bad
        else -> Color.White.copy(alpha = 0.45f)
    }
    val bg by animateColorAsState(target, tween(250), label = "opt")
    val fg = if (picked != null && (isCorrect || i == picked)) Color.White else Ink
    val mark = when {
        picked == null -> ""
        isCorrect -> "✓  "
        i == picked -> "✗  "
        else -> ""
    }
    Box(
        modifier
            .heightIn(min = 64.dp)
            .clip(RoundedCornerShape(20.dp))
            .background(bg)
            .clickable(enabled = picked == null) { onPick(i) }
            .padding(horizontal = 18.dp, vertical = 12.dp),
        contentAlignment = if (q.style == OptionStyle.HANZI) Alignment.Center else Alignment.CenterStart,
    ) {
        when (q.style) {
            OptionStyle.HANZI -> Text(mark + text, color = fg, fontSize = 30.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            OptionStyle.PINYIN -> Text(if (picked != null && (isCorrect || i == picked)) AnnotatedString(mark + text) else pinyinColored(text), color = fg, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            OptionStyle.TEXT -> Text(mark + text, color = fg, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, lineHeight = 22.sp)
        }
    }
}

private fun pinyinColored(text: String): AnnotatedString = buildAnnotatedString {
    val parts = text.split(" ")
    parts.forEachIndexed { i, s ->
        withStyle(SpanStyle(color = TonesOnLight[Pinyin.toneOf(s) - 1])) { append(s) }
        if (i < parts.lastIndex) append(" ")
    }
}

@Composable
private fun Feedback(q: Question) {
    val picked = QuizSession.picked ?: return
    val ok = picked == q.correct
    if (ok) {
        // jawaban benar: lanjut otomatis
        LaunchedEffect(q) {
            delay(850)
            if (QuizSession.question == q) QuizSession.next()
        }
        Text(q.explain, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(horizontal = 4.dp))
    } else {
        Column(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(Color.White.copy(alpha = 0.95f)).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text("Jawaban yang benar:", color = Bad, fontWeight = FontWeight.Bold, fontSize = 14.sp)
            Text(q.explain, color = Ink, fontSize = 17.sp, fontWeight = FontWeight.SemiBold, lineHeight = 24.sp)
            Text("+1 soal tambahan 😼", color = Ink.copy(alpha = 0.7f), fontSize = 13.sp)
            Spacer(Modifier.height(4.dp))
            Text(
                "Lanjut →",
                color = Color.White, fontWeight = FontWeight.Bold, fontSize = 17.sp, textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(XB.pink).clickable { QuizSession.next() }.padding(vertical = 14.dp),
            )
        }
    }
}

@Composable
private fun DoneScreen(r: Result, onFinish: () -> Unit) {
    BoxWithConstraints(Modifier.fillMaxSize().windowInsetsPadding(WindowInsets.safeDrawing), contentAlignment = Alignment.Center) {
        val small = maxHeight < 600.dp
        Column(
            Modifier.widthIn(max = 460.dp).fillMaxWidth().verticalScroll(rememberScrollState()).padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Image(painterResource(R.drawable.hacimi_joy), contentDescription = "Hacimi", modifier = Modifier.size(if (small) 120.dp else 170.dp))
            Text("早安！", color = Ink, fontSize = 52.sp, fontWeight = FontWeight.Black, fontFamily = FontFamily.Serif)
            Text("Selamat pagi! Alarm sudah mati ☀️", color = Ink, fontSize = 19.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Stat("Benar", "${r.correct}", Modifier.weight(1f))
                Stat("Salah", "${r.wrong}", Modifier.weight(1f))
                Stat("Waktu", "%d:%02d".format(r.seconds / 60, r.seconds % 60), Modifier.weight(1f))
            }
            Text(
                "Mulai hari ini 🌞",
                color = Color.White, fontWeight = FontWeight.Bold, fontSize = 18.sp, textAlign = TextAlign.Center,
                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(XB.pink).clickable(onClick = onFinish).padding(vertical = 16.dp),
            )
        }
    }
}

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    Column(
        modifier.clip(RoundedCornerShape(20.dp)).background(Color.White.copy(alpha = 0.7f)).padding(vertical = 14.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(value, color = Ink, fontSize = 26.sp, fontWeight = FontWeight.Black)
        Text(label, color = Ink.copy(alpha = 0.7f), fontSize = 13.sp)
    }
}
