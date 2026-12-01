package id.xiaobu.widget

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.xiaobu.widget.data.Settings
import id.xiaobu.widget.data.Word
import id.xiaobu.widget.data.XiaobuData
import id.xiaobu.widget.ui.XB
import id.xiaobu.widget.ui.XiaobuTheme
import id.xiaobu.widget.ui.appScope
import id.xiaobu.widget.ui.pinyinText
import id.xiaobu.widget.widget.WidgetOps
import kotlinx.coroutines.launch
import java.util.Locale

/** Kartu detail yang muncul saat hanzi atau tombol suara di widget diketuk. */
class DetailActivity : ComponentActivity(), TextToSpeech.OnInitListener {

    companion object {
        const val EXTRA_INDEX = "idx"
        const val XIAOBU_URL = "https://xiaobu-kelas.netlify.app/"
    }

    private var tts: TextToSpeech? = null
    private var ttsReady by mutableStateOf<Boolean?>(null)
    private lateinit var word: Word

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val data = XiaobuData.get(this)
        val w = data.words.getOrNull(intent.getIntExtra(EXTRA_INDEX, -1))
        if (w == null) {
            finish()
            return
        }
        word = w
        tts = TextToSpeech(this, this)

        setContent {
            XiaobuTheme {
                var known by remember { mutableStateOf(w.key in Settings.read(this).known) }
                DetailScreen(
                    data = data,
                    word = w,
                    known = known,
                    ttsReady = ttsReady,
                    onSpeak = ::speak,
                    onToggleKnown = {
                        known = !known
                        setKnown(known)
                    },
                    onOpenApp = {
                        runCatching { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(XIAOBU_URL))) }
                        finish()
                    },
                    onClose = ::finish,
                )
            }
        }
    }

    override fun onInit(status: Int) {
        val t = tts ?: return
        if (status != TextToSpeech.SUCCESS) {
            ttsReady = false
            return
        }
        val ok = t.setLanguage(Locale.TAIWAN) >= TextToSpeech.LANG_AVAILABLE ||
            t.setLanguage(Locale.CHINESE) >= TextToSpeech.LANG_AVAILABLE
        t.setSpeechRate(0.85f)
        ttsReady = ok
        if (ok) speak()
    }

    private fun speak() {
        when (ttsReady) {
            true -> tts?.speak(word.hanzi, TextToSpeech.QUEUE_FLUSH, null, "xiaobu")
            false -> Toast.makeText(this, "Suara Mandarin belum terpasang. Pasang di Pengaturan → Text-to-speech.", Toast.LENGTH_LONG).show()
            null -> Unit
        }
    }

    private fun setKnown(known: Boolean) {
        val s = Settings.read(this)
        Settings.write(this, s.copy(known = if (known) s.known + word.key else s.known - word.key))
        if (known) {
            Toast.makeText(this, "Sip! 「${word.hanzi}」 tidak akan muncul lagi di widget.", Toast.LENGTH_SHORT).show()
            val ctx = applicationContext
            val idx = word.index
            appScope.launch { WidgetOps.replaceWord(ctx, idx) }
        }
    }

    override fun onDestroy() {
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }
}

@Composable
private fun DetailScreen(
    data: XiaobuData,
    word: Word,
    known: Boolean,
    ttsReady: Boolean?,
    onSpeak: () -> Unit,
    onToggleKnown: () -> Unit,
    onOpenApp: () -> Unit,
    onClose: () -> Unit,
) {
    val dark = isSystemInDarkTheme()
    val cs = MaterialTheme.colorScheme
    val noRipple = remember { MutableInteractionSource() }
    val hzSize = when (word.chars.size) { 1, 2 -> 84.sp; 3 -> 66.sp; 4 -> 54.sp; else -> 42.sp }
    val level = data.level(word)
    val cat = data.category(word)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .clickable(interactionSource = noRipple, indication = null, onClick = onClose)
            .padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        Box(contentAlignment = Alignment.TopCenter) {
            Column(
                modifier = Modifier
                    .widthIn(max = 440.dp)
                    .fillMaxWidth()
                    .padding(top = 70.dp)
                    .clip(RoundedCornerShape(32.dp))
                    .background(Brush.linearGradient(if (dark) XB.darkGradient else XB.lightGradient))
                    .clickable(interactionSource = noRipple, indication = null) {}
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 22.dp, vertical = 20.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Spacer(Modifier.height(44.dp))
                Text(
                    word.hanzi,
                    fontSize = hzSize,
                    fontFamily = FontFamily.Serif,
                    fontWeight = FontWeight.Bold,
                    color = cs.onSurface,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.clickable(onClick = onSpeak),
                )
                Text(pinyinText(word, dark), fontSize = 24.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(10.dp))
                Text(word.meanId, fontSize = 21.sp, fontWeight = FontWeight.SemiBold, color = cs.onSurface, textAlign = TextAlign.Center)
                if (word.meanEn.isNotBlank() && word.meanEn != word.meanId) {
                    Text(word.meanEn, fontSize = 15.sp, color = cs.onSurfaceVariant, textAlign = TextAlign.Center)
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    level?.let { Pill("${it.emoji} ${it.en} · ${it.cefr}") }
                    cat?.let { Pill("${it.emoji} ${it.id}") }
                }

                val hints = data.hintsFor(word)
                if (hints.isNotEmpty()) {
                    Spacer(Modifier.height(16.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(20.dp))
                            .background(cs.surface.copy(alpha = 0.6f))
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Text("Arti per huruf", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = cs.primary)
                        hints.forEach { h ->
                            Row(verticalAlignment = Alignment.Top) {
                                Box(
                                    modifier = Modifier
                                        .size(40.dp)
                                        .clip(RoundedCornerShape(12.dp))
                                        .background(cs.secondaryContainer),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(h.char, fontSize = 22.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, color = cs.onSecondaryContainer)
                                }
                                Spacer(Modifier.width(12.dp))
                                Column(Modifier.weight(1f)) {
                                    Text(h.meaning, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, color = cs.onSurface)
                                    if (h.story.isNotBlank()) Text(h.story, fontSize = 13.sp, color = cs.onSurfaceVariant, lineHeight = 18.sp)
                                }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(18.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                    FilledTonalButton(onClick = onSpeak, enabled = ttsReady != null, modifier = Modifier.weight(1f)) {
                        Text(if (ttsReady == null) "Memuat suara…" else "🔊  Dengar")
                    }
                    if (known) {
                        OutlinedButton(onClick = onToggleKnown, modifier = Modifier.weight(1f)) { Text("↺  Batal hafal") }
                    } else {
                        Button(onClick = onToggleKnown, modifier = Modifier.weight(1f)) { Text("✓  Sudah hafal") }
                    }
                }
                Spacer(Modifier.height(4.dp))
                androidx.compose.material3.TextButton(onClick = onOpenApp) { Text("Buka Xiaobu Kelas →") }
            }
            Image(
                painter = painterResource(if (known) R.drawable.hacimi_joy else R.drawable.hacimi_wave),
                contentDescription = "Hacimi",
                modifier = Modifier.size(128.dp),
            )
        }
    }
}

@Composable
private fun Pill(text: String) {
    Text(
        text,
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
            .padding(horizontal = 10.dp, vertical = 4.dp),
    )
}
