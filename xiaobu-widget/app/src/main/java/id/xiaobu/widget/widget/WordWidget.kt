package id.xiaobu.widget.widget

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.datastore.preferences.core.Preferences
import androidx.glance.ColorFilter
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.Image
import androidx.glance.ImageProvider
import androidx.glance.LocalSize
import androidx.glance.action.Action
import androidx.glance.action.actionParametersOf
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetManager
import androidx.glance.appwidget.SizeMode
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.action.actionStartActivity
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.background
import androidx.glance.currentState
import androidx.glance.layout.Alignment
import androidx.glance.layout.Box
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxHeight
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.height
import androidx.glance.layout.padding
import androidx.glance.layout.size
import androidx.glance.layout.width
import androidx.glance.state.GlanceStateDefinition
import androidx.glance.state.PreferencesGlanceStateDefinition
import androidx.glance.text.FontFamily
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import id.xiaobu.widget.DetailActivity
import id.xiaobu.widget.R
import id.xiaobu.widget.data.Hacimi
import id.xiaobu.widget.data.MeaningLang
import id.xiaobu.widget.data.Picker
import id.xiaobu.widget.data.Settings
import id.xiaobu.widget.data.Word
import id.xiaobu.widget.data.XiaobuData
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class WordWidget : GlanceAppWidget() {

    // Exact: widget digambar ulang untuk ukuran sebenarnya, jadi tata letak menyesuaikan setiap kali di-resize.
    override val sizeMode: SizeMode = SizeMode.Exact

    override val stateDefinition: GlanceStateDefinition<*> = PreferencesGlanceStateDefinition

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val data = withContext(Dispatchers.IO) { XiaobuData.get(context) }
        val seed = runCatching { GlanceAppWidgetManager(context).getAppWidgetId(id) }.getOrDefault(0)
        provideContent {
            val st = currentState<Preferences>()
            val s = Settings.read(context)
            val word = data.words.getOrNull(st[Keys.IDX] ?: -1) ?: Picker.seeded(data, s, seed)
            val revealed = !s.flashcard || st[Keys.REVEAL] == true
            val pose = Hacimi.pose(word, s.flashcard, revealed, st[Keys.MOOD], st[Keys.LINE], st[Keys.MOOD_AT])
            WidgetBody(context, data, s, word, revealed, pose)
        }
    }
}

private val PAD = 14.dp
private val BTN = 34.dp

/* ---------- tata letak utama ---------- */

@Composable
private fun WidgetBody(context: Context, data: XiaobuData, s: Settings, word: Word, revealed: Boolean, pose: Hacimi.Pose) {
    val size = LocalSize.current
    val pal = Palettes.of(s.theme, s.opacity)
    val w = size.width
    val h = size.height

    // Hacimi berdiri di samping kartu (di area transparan) kalau widget cukup lebar.
    val sideMascot = s.mascot && w >= 230.dp && h >= 90.dp
    val mascotW: Dp = if (sideMascot) minOf(w * 0.30f, h * 0.92f, 150.dp) else 0.dp
    val cardW = w - mascotW
    val ui = Ui(context, data, s, word, revealed, pose, pal)

    Row(modifier = GlanceModifier.fillMaxSize(), verticalAlignment = Alignment.Bottom) {
        Box(
            modifier = GlanceModifier
                .defaultWeight()
                .fillMaxHeight()
                .background(pal.card)
                .cornerRadius(26.dp),
        ) {
            when {
                h < 105.dp -> TinyCard(ui, cardW, h)
                h < 230.dp -> NormalCard(ui, cardW, h, smallMascot = s.mascot && !sideMascot)
                else -> LargeCard(ui, cardW, h, smallMascot = s.mascot && !sideMascot)
            }
        }
        if (sideMascot) MascotColumn(ui, mascotW, h)
    }
}

/** Semua yang dibutuhkan komponen kecil, supaya tidak perlu dioper satu per satu. */
private class Ui(
    val context: Context,
    val data: XiaobuData,
    val s: Settings,
    val word: Word,
    val revealed: Boolean,
    val pose: Hacimi.Pose,
    val pal: Pal,
) {
    val detail: Action = actionStartActivity(
        Intent(context, DetailActivity::class.java)
            .setData(Uri.parse("xiaobu://word/${word.index}"))
            .putExtra(DetailActivity.EXTRA_INDEX, word.index)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK),
    )
    val next: Action = actionRunCallback<StepAction>(actionParametersOf(DirKey to 1))
    val prev: Action = actionRunCallback<StepAction>(actionParametersOf(DirKey to -1))
    val reveal: Action = actionRunCallback<RevealAction>()
    val poke: Action = actionRunCallback<PokeAction>()

    val mainMeaning: String get() = if (s.lang == MeaningLang.EN) word.meanEn else word.meanId
    val secondMeaning: String? get() = when (s.lang) {
        MeaningLang.BOTH -> word.meanEn.takeIf { it != word.meanId }
        else -> null
    }
    /** Untuk ukuran besar: tampilkan bahasa yang satunya juga. */
    val otherMeaning: String get() = if (s.lang == MeaningLang.EN) word.meanId else word.meanEn
}

/* ---------- ukuran kecil (1 baris) ---------- */

@Composable
private fun TinyCard(ui: Ui, cardW: Dp, h: Dp) {
    val hz = hanziSize(ui.word, availW = cardW * 0.45f, availH = (h - 16.dp) * 0.8f, max = 56f)
    Row(
        modifier = GlanceModifier.fillMaxSize().padding(horizontal = 12.dp, vertical = 6.dp).clickable(ui.next),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Hanzi(ui, hz)
        Spacer(GlanceModifier.width(10.dp))
        Column(modifier = GlanceModifier.defaultWeight()) {
            Pinyin(ui, 13.sp)
            if (ui.revealed) {
                Text(ui.mainMeaning, maxLines = 1, style = TextStyle(color = ui.pal.ink2, fontSize = 13.sp))
            } else {
                Text("Ketuk untuk kata lain · 👁 arti", maxLines = 1, style = TextStyle(color = ui.pal.ink3, fontSize = 11.sp))
            }
        }
        if (cardW >= 200.dp) {
            Spacer(GlanceModifier.width(6.dp))
            if (!ui.revealed) IconBtn(R.drawable.ic_eye, "Lihat arti", ui.pal, ui.reveal, 30.dp)
            else IconBtn(R.drawable.ic_next, "Kata berikutnya", ui.pal, ui.next, 30.dp)
        }
    }
}

/* ---------- ukuran sedang (4x2, 2x2, 3x2, ...) ---------- */

@Composable
private fun NormalCard(ui: Ui, cardW: Dp, h: Dp, smallMascot: Boolean) {
    val showActions = h >= 140.dp
    val showSecond = ui.secondMeaning != null && h >= 175.dp
    val reserved = PAD * 2 + 22.dp + 20.dp + (if (showSecond) 18.dp else 0.dp) + (if (showActions) BTN + 8.dp else 0.dp)
    val hz = hanziSize(ui.word, availW = cardW - PAD * 2, availH = (h - reserved) / 1.25f, max = 72f)

    Column(modifier = GlanceModifier.fillMaxSize().padding(PAD)) {
        Spacer(GlanceModifier.defaultWeight())
        Hanzi(ui, hz)
        Pinyin(ui, if (h >= 160.dp) 16.sp else 14.sp)
        Spacer(GlanceModifier.height(2.dp))
        Meaning(ui, 15.sp, maxLines = if (h >= 190.dp) 2 else 1)
        if (showSecond && ui.revealed) {
            Text(ui.secondMeaning!!, maxLines = 1, style = TextStyle(color = ui.pal.ink3, fontSize = 12.sp))
        }
        Spacer(GlanceModifier.defaultWeight())
        if (showActions) ActionRow(ui, cardW, smallMascot)
    }
}

/* ---------- ukuran besar (4x3, 4x4, ...) ---------- */

@Composable
private fun LargeCard(ui: Ui, cardW: Dp, h: Dp, smallMascot: Boolean) {
    val pal = ui.pal
    val hints = if (ui.s.charHints && ui.revealed) ui.data.hintsFor(ui.word).take(if (h >= 320.dp) 3 else 2) else emptyList()
    val hintRows = hints.size * 34
    val reserved = PAD * 2 + 26.dp + 26.dp + 46.dp + hintRows.dp + BTN + 16.dp
    val hz = hanziSize(ui.word, availW = cardW - PAD * 2, availH = (h - reserved) / 1.25f, max = 96f)

    Column(modifier = GlanceModifier.fillMaxSize().padding(PAD)) {
        Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            LevelChip(ui)
            ui.data.category(ui.word)?.let { c ->
                if (cardW >= 250.dp) {
                    Spacer(GlanceModifier.width(6.dp))
                    Chip("${c.emoji} ${if (ui.s.lang == MeaningLang.EN) c.en else c.id}", pal)
                }
            }
            Spacer(GlanceModifier.defaultWeight())
            Text("小步", style = TextStyle(color = pal.accent, fontSize = 15.sp, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif))
        }
        Spacer(GlanceModifier.defaultWeight())
        Hanzi(ui, hz)
        Pinyin(ui, 18.sp)
        Spacer(GlanceModifier.height(4.dp))
        Meaning(ui, 17.sp, maxLines = 2)
        if (ui.revealed && ui.otherMeaning.isNotBlank() && ui.otherMeaning != ui.mainMeaning) {
            Text(ui.otherMeaning, maxLines = 1, style = TextStyle(color = pal.ink3, fontSize = 13.sp))
        }
        // Glance membatasi 10 anak per Column, jadi baris huruf dibungkus satu Column sendiri.
        if (hints.isNotEmpty()) Column(modifier = GlanceModifier.fillMaxWidth().padding(top = 8.dp)) {
            hints.forEach { hint ->
                Row(modifier = GlanceModifier.fillMaxWidth().padding(vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = GlanceModifier.size(28.dp).background(pal.chip).cornerRadius(9.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(hint.char, style = TextStyle(color = pal.ink, fontSize = 16.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold))
                    }
                    Spacer(GlanceModifier.width(8.dp))
                    Text(
                        if (hint.story.isNotBlank()) "${hint.meaning} — ${hint.story}" else hint.meaning,
                        maxLines = 2,
                        style = TextStyle(color = pal.ink2, fontSize = 11.sp),
                        modifier = GlanceModifier.defaultWeight(),
                    )
                }
            }
        }
        Spacer(GlanceModifier.defaultWeight())
        ActionRow(ui, cardW, smallMascot)
    }
}

/* ---------- Hacimi ---------- */

@Composable
private fun MascotColumn(ui: Ui, mascotW: Dp, h: Dp) {
    val bubbleSpace = h - mascotW
    Column(
        modifier = GlanceModifier.width(mascotW).fillMaxHeight(),
        verticalAlignment = Alignment.Bottom,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        if (bubbleSpace >= 40.dp && ui.pose.line.isNotBlank()) {
            Box(
                modifier = GlanceModifier
                    .fillMaxWidth()
                    .padding(start = 4.dp)
                    .background(ui.pal.bubble)
                    .cornerRadius(14.dp)
                    .clickable(ui.poke),
            ) {
                Text(
                    ui.pose.line,
                    maxLines = if (bubbleSpace >= 90.dp) 4 else 2,
                    style = TextStyle(color = ui.pal.bubbleInk, fontSize = 11.sp, fontWeight = FontWeight.Medium),
                    modifier = GlanceModifier.padding(horizontal = 8.dp, vertical = 5.dp),
                )
            }
            Spacer(GlanceModifier.height(2.dp))
        }
        Image(
            provider = ImageProvider(ui.pose.mood.drawable),
            contentDescription = "Hacimi",
            modifier = GlanceModifier.size(mascotW).clickable(ui.poke),
        )
    }
}

/* ---------- komponen kecil ---------- */

@Composable
private fun Hanzi(ui: Ui, size: TextUnit) {
    Text(
        ui.word.hanzi,
        maxLines = 1,
        modifier = GlanceModifier.clickable(ui.detail),
        style = TextStyle(color = ui.pal.ink, fontSize = size, fontWeight = FontWeight.Bold, fontFamily = FontFamily.Serif),
    )
}

@Composable
private fun Pinyin(ui: Ui, size: TextUnit) {
    val syl = ui.word.syllables
    if (syl.size > 8) {
        Text(ui.word.pinyin, maxLines = 1, style = TextStyle(color = ui.pal.tones[ui.word.tone(0) - 1], fontSize = size, fontWeight = FontWeight.Bold))
        return
    }
    Row {
        syl.forEachIndexed { i, s ->
            Text(
                if (i < syl.lastIndex) "$s " else s,
                maxLines = 1,
                style = TextStyle(color = ui.pal.tones[ui.word.tone(i) - 1], fontSize = size, fontWeight = FontWeight.Bold),
            )
        }
    }
}

@Composable
private fun Meaning(ui: Ui, size: TextUnit, maxLines: Int) {
    if (ui.revealed) {
        Text(ui.mainMeaning, maxLines = maxLines, style = TextStyle(color = ui.pal.ink2, fontSize = size, fontWeight = FontWeight.Medium))
    } else {
        Box(modifier = GlanceModifier.background(ui.pal.chip).cornerRadius(12.dp).clickable(ui.reveal)) {
            Text(
                "👁  Ketuk untuk lihat arti",
                maxLines = 1,
                style = TextStyle(color = ui.pal.ink2, fontSize = 12.sp, fontWeight = FontWeight.Medium),
                modifier = GlanceModifier.padding(horizontal = 10.dp, vertical = 4.dp),
            )
        }
    }
}

@Composable
private fun ActionRow(ui: Ui, cardW: Dp, smallMascot: Boolean) {
    val pal = ui.pal
    Row(modifier = GlanceModifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        if (smallMascot) {
            Image(
                provider = ImageProvider(ui.pose.mood.drawable),
                contentDescription = "Hacimi",
                modifier = GlanceModifier.size(BTN + 6.dp).clickable(ui.poke),
            )
        } else if (cardW >= 190.dp) {
            LevelChip(ui)
        }
        Spacer(GlanceModifier.defaultWeight())
        if (!ui.revealed) {
            IconBtn(R.drawable.ic_eye, "Lihat arti", pal, ui.reveal)
            Spacer(GlanceModifier.width(6.dp))
        }
        if (cardW >= 170.dp) {
            IconBtn(R.drawable.ic_volume, "Dengar", pal, ui.detail)
            Spacer(GlanceModifier.width(6.dp))
        }
        if (cardW >= 210.dp) {
            IconBtn(R.drawable.ic_prev, "Kata sebelumnya", pal, ui.prev)
            Spacer(GlanceModifier.width(6.dp))
        }
        IconBtn(R.drawable.ic_next, "Kata berikutnya", pal, ui.next)
    }
}

@Composable
private fun LevelChip(ui: Ui) {
    val lv = ui.data.level(ui.word) ?: return
    Chip("${lv.emoji} ${lv.en}", ui.pal)
}

@Composable
private fun Chip(text: String, pal: Pal) {
    Box(modifier = GlanceModifier.background(pal.chip).cornerRadius(10.dp)) {
        Text(
            text,
            maxLines = 1,
            style = TextStyle(color = pal.ink2, fontSize = 11.sp, fontWeight = FontWeight.Medium),
            modifier = GlanceModifier.padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}

@Composable
private fun IconBtn(icon: Int, desc: String, pal: Pal, action: Action, size: Dp = BTN) {
    Box(
        modifier = GlanceModifier.size(size).background(pal.button).cornerRadius(size / 2).clickable(action),
        contentAlignment = Alignment.Center,
    ) {
        Image(
            provider = ImageProvider(icon),
            contentDescription = desc,
            modifier = GlanceModifier.size(size * 0.56f),
            colorFilter = ColorFilter.tint(pal.ink),
        )
    }
}

/** Ukuran hanzi yang muat di ruang yang tersedia (lebar dibagi jumlah huruf, dibatasi tinggi). */
private fun hanziSize(word: Word, availW: Dp, availH: Dp, max: Float): TextUnit {
    val n = word.chars.size.coerceAtLeast(1)
    val byWidth = availW.value / (n * 1.1f)
    return minOf(byWidth, availH.value, max).coerceAtLeast(18f).sp
}

