package id.xiaobu.widget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import id.xiaobu.widget.data.MeaningLang
import id.xiaobu.widget.data.Picker
import id.xiaobu.widget.data.ROTATE_OPTIONS
import id.xiaobu.widget.data.Settings
import id.xiaobu.widget.data.WidgetTheme
import id.xiaobu.widget.data.Word
import id.xiaobu.widget.data.XiaobuData
import id.xiaobu.widget.alarm.AlarmService
import id.xiaobu.widget.ui.AlarmTab
import id.xiaobu.widget.ui.XiaobuTheme
import id.xiaobu.widget.ui.appScope
import id.xiaobu.widget.ui.pinyinText
import id.xiaobu.widget.widget.Rotation
import id.xiaobu.widget.widget.WidgetOps
import id.xiaobu.widget.widget.WordWidgetReceiver
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    companion object {
        const val EXTRA_TAB = "tab"
        const val TAB_WIDGET = 0
        const val TAB_ALARM = 1
    }

    private var resumeTick by mutableIntStateOf(0)
    private var tab by mutableIntStateOf(TAB_WIDGET)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        AlarmService.ensureChannel(this)
        tab = savedInstanceState?.getInt(EXTRA_TAB) ?: intent.getIntExtra(EXTRA_TAB, TAB_WIDGET)
        val data = XiaobuData.get(this)
        setContent {
            XiaobuTheme {
                AppRoot(data, tab, resumeTick) { tab = it }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        tab = intent.getIntExtra(EXTRA_TAB, tab)
    }

    override fun onResume() {
        super.onResume()
        resumeTick++   // cek ulang izin setelah kembali dari Pengaturan
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putInt(EXTRA_TAB, tab)
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AppRoot(data: XiaobuData, tab: Int, resumeTick: Int, onTab: (Int) -> Unit) {
    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
                NavigationBarItem(
                    selected = tab == MainActivity.TAB_WIDGET,
                    onClick = { onTab(MainActivity.TAB_WIDGET) },
                    icon = { Icon(painterResource(R.drawable.ic_widget), contentDescription = null) },
                    label = { Text("Widget") },
                )
                NavigationBarItem(
                    selected = tab == MainActivity.TAB_ALARM,
                    onClick = { onTab(MainActivity.TAB_ALARM) },
                    icon = { Icon(painterResource(R.drawable.ic_alarm), contentDescription = null) },
                    label = { Text("Alarm") },
                )
            }
        },
    ) { padding ->
        Box(Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            if (tab == MainActivity.TAB_ALARM) AlarmTab(resumeTick) else SettingsScreen(data)
        }
    }
}

private fun pinWidget(context: Context) {
    val mgr = AppWidgetManager.getInstance(context)
    val ok = mgr.isRequestPinAppWidgetSupported &&
        mgr.requestPinAppWidget(ComponentName(context, WordWidgetReceiver::class.java), null, null)
    if (!ok) {
        Toast.makeText(context, "Tekan lama layar utama → Widget → Xiaobu Widget", Toast.LENGTH_LONG).show()
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SettingsScreen(data: XiaobuData) {
    val ctx = LocalContext.current
    var s by remember { mutableStateOf(Settings.read(ctx)) }
    var sample by remember { mutableStateOf(Picker.random(data, s)) }
    var opacityDraft by remember { mutableFloatStateOf(s.opacity.toFloat()) }

    fun save(new: Settings, reroll: Boolean = false) {
        s = new
        Settings.write(ctx, new)
        val app = ctx.applicationContext
        appScope.launch { if (reroll) WidgetOps.stepAll(app) else WidgetOps.refreshAll(app) }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .windowInsetsPadding(WindowInsets.safeDrawing)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Xiaobu Widget", fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.onBackground)
                Text("Kosakata Mandarin di layar utama, ditemani Hacimi", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text("小步", fontSize = 30.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
        }

        // Pratinjau di atas "wallpaper" supaya efek transparan terlihat.
        WidgetPreview(data, s, sample, onTap = { sample = Picker.random(data, s, sample.index) }, opacity = opacityDraft.toInt())
        Text("Ketuk pratinjau untuk ganti kata", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.align(Alignment.CenterHorizontally))

        Button(onClick = { pinWidget(ctx) }, modifier = Modifier.fillMaxWidth().height(52.dp)) {
            Text("＋  Tambahkan widget ke layar utama", fontSize = 16.sp, fontWeight = FontWeight.Bold)
        }

        Section("Tampilan") {
            Text("Tema", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                WidgetTheme.entries.forEach { t ->
                    FilterChip(selected = s.theme == t, onClick = { save(s.copy(theme = t)) }, label = { Text(t.label) })
                }
            }
            Spacer(Modifier.height(6.dp))
            Text(
                "Kepekatan latar: ${opacityDraft.toInt()}%" + if (opacityDraft.toInt() == 0) " (transparan penuh)" else "",
                fontWeight = FontWeight.SemiBold,
            )
            Slider(
                value = opacityDraft,
                onValueChange = { opacityDraft = it },
                onValueChangeFinished = { save(s.copy(opacity = opacityDraft.toInt())) },
                valueRange = 0f..100f,
                steps = 19,
            )
            Text(
                "Geser ke kiri supaya wallpaper terlihat. Di wallpaper gelap pakai tema Kaca gelap atau Malam (tulisan putih); di wallpaper terang pakai Kaca terang atau Sakura (tulisan gelap).",
                fontSize = 12.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            ToggleRow("Tampilkan Hacimi", "Maskot di samping kartu, bisa disentuh", s.mascot) { save(s.copy(mascot = it)) }
            ToggleRow("Arti per huruf", "Di widget ukuran besar", s.charHints) { save(s.copy(charHints = it)) }
        }

        Section("Kosakata") {
            Text("Level yang ditampilkan", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                data.levels.forEachIndexed { i, lv ->
                    val n = data.countInLevel(i)
                    if (n > 0) {
                        FilterChip(
                            selected = i in s.levels,
                            onClick = {
                                val next = if (i in s.levels) s.levels - i else s.levels + i
                                if (next.isNotEmpty()) {
                                    save(s.copy(levels = next), reroll = true)
                                    sample = Picker.random(data, s)
                                }
                            },
                            label = { Text("${lv.emoji} ${lv.en} · $n") },
                        )
                    }
                }
            }
            Text("Bahasa arti", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                MeaningLang.entries.forEach { l ->
                    FilterChip(selected = s.lang == l, onClick = { save(s.copy(lang = l)) }, label = { Text(l.label) })
                }
            }
            ToggleRow("Mode tebak arti", "Arti disembunyikan sampai kamu ketuk 👁", s.flashcard) { save(s.copy(flashcard = it)) }
        }

        Section("Ganti kata otomatis") {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ROTATE_OPTIONS.forEach { (min, label) ->
                    FilterChip(
                        selected = s.rotateMinutes == min,
                        onClick = {
                            save(s.copy(rotateMinutes = min))
                            Rotation.schedule(ctx, min)
                        },
                        label = { Text(label) },
                    )
                }
            }
            Text("Kamu juga selalu bisa ganti kata dengan tombol › di widget.", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        Section("Sudah hafal") {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(
                    if (s.known.isEmpty()) "Belum ada. Ketuk hanzi di widget → \"Sudah hafal\" supaya kata itu tidak muncul lagi."
                    else "${s.known.size} kata ditandai hafal dan tidak muncul di widget.",
                    modifier = Modifier.weight(1f),
                    fontSize = 14.sp,
                )
                if (s.known.isNotEmpty()) TextButton(onClick = { save(s.copy(known = emptySet())) }) { Text("Reset") }
            }
        }

        Text(
            "Data: Xiaobu Kelas · ${"%,d".format(data.words.size).replace(',', '.')} kata (Novice 1 – Level 4)",
            fontSize = 12.sp,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.align(Alignment.CenterHorizontally),
        )
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun Section(title: String, content: @Composable () -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(24.dp))
            .background(MaterialTheme.colorScheme.surface)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, fontSize = 18.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
        content()
    }
}

@Composable
private fun ToggleRow(title: String, subtitle: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier.fillMaxWidth().clickable { onChange(!checked) }.padding(vertical = 4.dp),
    ) {
        Column(Modifier.weight(1f)) {
            Text(title, fontWeight = FontWeight.SemiBold)
            Text(subtitle, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Switch(checked = checked, onCheckedChange = onChange)
    }
}

/** Tiruan widget (Compose biasa) untuk pratinjau di layar pengaturan. */
@Composable
private fun WidgetPreview(data: XiaobuData, s: Settings, word: Word, onTap: () -> Unit, opacity: Int) {
    val sysDark = isSystemInDarkTheme()
    val dark = when (s.theme) {
        WidgetTheme.GLASS_DARK, WidgetTheme.NIGHT -> true
        WidgetTheme.SYSTEM -> sysDark
        else -> false
    }
    val a = opacity / 100f
    val card = when (s.theme) {
        WidgetTheme.GLASS_LIGHT -> Color.White
        WidgetTheme.GLASS_DARK -> Color(0xFF1D1933)
        WidgetTheme.SAKURA -> Color(0xFFFFD6E2)
        WidgetTheme.NIGHT -> Color(0xFF231A4F)
        WidgetTheme.SYSTEM -> if (sysDark) Color(0xFF1D1933) else Color.White
    }.copy(alpha = a)
    val ink = if (dark) Color(0xFFF7F4FF) else Color(0xFF2F2A45)
    val ink2 = if (dark) Color(0xFFD4CEF0) else Color(0xFF575170)
    val meaning = if (s.lang == MeaningLang.EN) word.meanEn else word.meanId
    val level = data.level(word)

    Box(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(28.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF6A5ACD), Color(0xFFE56B9F), Color(0xFFFFB36B))))
            .clickable(onClick = onTap)
            .padding(14.dp),
    ) {
        Row(verticalAlignment = Alignment.Bottom, modifier = Modifier.fillMaxWidth().height(170.dp)) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxSize()
                    .clip(RoundedCornerShape(26.dp))
                    .background(card)
                    .padding(14.dp),
                verticalArrangement = Arrangement.Center,
            ) {
                Text(word.hanzi, fontSize = if (word.chars.size <= 2) 46.sp else 34.sp, fontFamily = FontFamily.Serif, fontWeight = FontWeight.Bold, color = ink, maxLines = 1)
                Text(pinyinText(word, dark), fontSize = 16.sp, fontWeight = FontWeight.Bold, maxLines = 1)
                if (s.flashcard) {
                    Text("👁  Ketuk untuk lihat arti", fontSize = 12.sp, color = ink2)
                } else {
                    Text(meaning, fontSize = 15.sp, color = ink2, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                Spacer(Modifier.weight(1f))
                level?.let { Text("${it.emoji} ${it.en}", fontSize = 11.sp, color = ink2) }
            }
            if (s.mascot) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(104.dp)) {
                    Text(
                        if (s.flashcard) "Hayo, artinya apa?" else "Kata ini, nih! 👉",
                        fontSize = 11.sp,
                        color = Color(0xFF2F2A45),
                        modifier = Modifier
                            .padding(start = 4.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xF7FFFFFF))
                            .padding(horizontal = 8.dp, vertical = 5.dp),
                    )
                    Image(
                        painter = painterResource(if (s.flashcard) R.drawable.hacimi_think else R.drawable.hacimi_point),
                        contentDescription = "Hacimi",
                        modifier = Modifier.size(100.dp),
                    )
                }
            }
        }
    }
}
