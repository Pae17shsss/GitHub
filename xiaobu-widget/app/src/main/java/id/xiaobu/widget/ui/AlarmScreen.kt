package id.xiaobu.widget.ui

import android.Manifest
import android.app.Activity
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TimePicker
import androidx.compose.material3.TimePickerDefaults
import androidx.compose.material3.rememberTimePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import id.xiaobu.widget.R
import id.xiaobu.widget.alarm.Alarm
import id.xiaobu.widget.alarm.AlarmScheduler
import id.xiaobu.widget.alarm.AlarmService
import id.xiaobu.widget.alarm.AlarmStore
import id.xiaobu.widget.alarm.QType
import id.xiaobu.widget.alarm.Sound
import id.xiaobu.widget.data.MeaningLang
import id.xiaobu.widget.data.XiaobuData
import java.util.Calendar

/* ======================= cek kesiapan HP ======================= */

private class Check(val title: String, val desc: String, val ok: Boolean, val fix: () -> Unit)

private fun appUri(ctx: Context) = Uri.parse("package:${ctx.packageName}")

private fun openSafely(ctx: Context, vararg intents: Intent) {
    for (i in intents) {
        if (runCatching { ctx.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }.isSuccess) return
    }
}

private fun checks(ctx: Context, askNotif: () -> Unit): List<Check> {
    val list = ArrayList<Check>()
    val notifOk = Build.VERSION.SDK_INT < 33 ||
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    list += Check("Notifikasi", "Supaya alarm bisa muncul.", notifOk, askNotif)
    list += Check("Alarm tepat waktu", "Supaya alarm berbunyi tepat di menitnya.", AlarmScheduler.canSchedule(ctx)) {
        if (Build.VERSION.SDK_INT >= 31) openSafely(ctx, Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, appUri(ctx)))
    }
    val fsOk = Build.VERSION.SDK_INT < 34 || ctx.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()
    list += Check("Layar penuh di layar kunci", "Supaya kuis langsung menutupi layar kunci.", fsOk) {
        if (Build.VERSION.SDK_INT >= 34) openSafely(ctx, Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, appUri(ctx)), Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, appUri(ctx)))
    }
    list += Check("Tampil di atas aplikasi lain", "Supaya kuis muncul lagi kalau kamu kabur ke aplikasi lain.", Settings.canDrawOverlays(ctx)) {
        openSafely(ctx, Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, appUri(ctx)))
    }
    val pm = ctx.getSystemService(PowerManager::class.java)
    list += Check("Baterai tanpa batasan", "Supaya Samsung tidak \"menidurkan\" alarm.", pm.isIgnoringBatteryOptimizations(ctx.packageName)) {
        @Suppress("BatteryLife")
        openSafely(ctx, Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, appUri(ctx)), Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS))
    }
    return list
}

/* ======================= daftar alarm ======================= */

private val DAY_ORDER = listOf(Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY, Calendar.SATURDAY, Calendar.SUNDAY)
private val DAY_SHORT = mapOf(
    Calendar.MONDAY to "Sen", Calendar.TUESDAY to "Sel", Calendar.WEDNESDAY to "Rab", Calendar.THURSDAY to "Kam",
    Calendar.FRIDAY to "Jum", Calendar.SATURDAY to "Sab", Calendar.SUNDAY to "Min",
)
private val WEEKDAYS = setOf(Calendar.MONDAY, Calendar.TUESDAY, Calendar.WEDNESDAY, Calendar.THURSDAY, Calendar.FRIDAY)
private val WEEKEND = setOf(Calendar.SATURDAY, Calendar.SUNDAY)

private fun daysText(days: Set<Int>): String = when {
    days.isEmpty() -> "Sekali"
    days.size == 7 -> "Setiap hari"
    days == WEEKDAYS -> "Senin–Jumat"
    days == WEEKEND -> "Akhir pekan"
    else -> DAY_ORDER.filter { it in days }.joinToString(" ") { DAY_SHORT.getValue(it) }
}

private fun untilText(at: Long): String {
    val mins = ((at - System.currentTimeMillis()) / 60000).coerceAtLeast(0)
    val h = mins / 60
    val m = mins % 60
    return when {
        h >= 24 -> "${h / 24} hari ${h % 24} jam lagi"
        h > 0 -> "$h jam $m menit lagi"
        else -> "$m menit lagi"
    }
}

@Composable
fun AlarmTab(resumeTick: Int) {
    val ctx = LocalContext.current
    var alarms by remember { mutableStateOf(AlarmStore.all(ctx)) }
    var editing by remember { mutableStateOf<Alarm?>(null) }
    var tick by remember { mutableStateOf(0) }
    fun reload() { alarms = AlarmStore.all(ctx); tick++ }

    val notifLauncher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (!granted) openSafely(ctx, Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, ctx.packageName))
        tick++
    }
    val askNotif = { if (Build.VERSION.SDK_INT >= 33) notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }

    val current = editing
    if (current != null) {
        BackHandler { editing = null }
        AlarmEditor(
            initial = current,
            isNew = AlarmStore.get(ctx, current.id) == null,
            onDone = { editing = null; reload() },
        )
        return
    }

    val checkList = remember(resumeTick, tick) { checks(ctx, askNotif) }
    val next = remember(resumeTick, tick, alarms) { AlarmScheduler.nextAlarm(ctx) }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("Alarm Xiaobu", fontSize = 26.sp, fontWeight = FontWeight.ExtraBold, color = MaterialTheme.colorScheme.onBackground)
                Text("Alarm baru berhenti setelah kamu menjawab soal Mandarin", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Text("鬧鐘", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
        }

        SetupCard(checkList)

        if (next != null) {
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(MaterialTheme.colorScheme.secondaryContainer).padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Image(painterResource(R.drawable.hacimi_sleepy), null, Modifier.size(54.dp))
                Spacer(Modifier.size(10.dp))
                Column {
                    Text("Alarm berikutnya ${next.first.timeText}", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSecondaryContainer)
                    Text(untilText(next.second), fontSize = 13.sp, color = MaterialTheme.colorScheme.onSecondaryContainer)
                }
            }
        }

        if (alarms.isEmpty()) {
            Column(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(24.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Image(painterResource(R.drawable.hacimi_think), null, Modifier.size(110.dp))
                Text("Belum ada alarm", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                Text("Buat alarm pertamamu. Untuk mematikannya, kamu harus menjawab soal kosakata & kalimat dari Xiaobu.", fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }

        alarms.forEach { a ->
            AlarmCard(a, onClick = { editing = a }, onToggle = { on ->
                val na = a.copy(enabled = on)
                AlarmStore.save(ctx, na)
                val at = AlarmScheduler.schedule(ctx, na)
                if (at != null) Toast.makeText(ctx, "Alarm berbunyi ${untilText(at)}", Toast.LENGTH_SHORT).show()
                reload()
            })
        }

        Button(
            onClick = { editing = Alarm(id = AlarmStore.newId(ctx), hour = 6, minute = 0, days = WEEKDAYS) },
            modifier = Modifier.fillMaxWidth().height(54.dp),
        ) { Text("＋  Tambah alarm", fontSize = 16.sp, fontWeight = FontWeight.Bold) }
        Spacer(Modifier.height(12.dp))
    }
}

@Composable
private fun SetupCard(list: List<Check>) {
    val missing = list.filter { !it.ok }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp))
            .background(if (missing.isEmpty()) MaterialTheme.colorScheme.surface else MaterialTheme.colorScheme.primaryContainer)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (missing.isEmpty()) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("✅", fontSize = 20.sp)
                Spacer(Modifier.size(8.dp))
                Text("HP sudah siap untuk alarm", fontWeight = FontWeight.Bold)
            }
            return@Column
        }
        Text("Siapkan HP-mu (${list.size - missing.size}/${list.size})", fontWeight = FontWeight.Bold, fontSize = 17.sp, color = MaterialTheme.colorScheme.onPrimaryContainer)
        Text("Ketuk tiap izin di bawah. Tanpa ini alarm bisa telat atau gampang dikabur.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onPrimaryContainer)
        list.forEach { c ->
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(MaterialTheme.colorScheme.surface.copy(alpha = 0.7f))
                    .clickable(enabled = !c.ok) { c.fix() }.padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(if (c.ok) "✅" else "⚠️", fontSize = 18.sp)
                Spacer(Modifier.size(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(c.title, fontWeight = FontWeight.SemiBold)
                    Text(c.desc, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (!c.ok) Text("Izinkan", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun AlarmCard(a: Alarm, onClick: () -> Unit, onToggle: (Boolean) -> Unit) {
    val dim = if (a.enabled) 1f else 0.5f
    Row(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).clickable(onClick = onClick).padding(18.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(Modifier.weight(1f)) {
            Text(a.timeText, fontSize = 44.sp, fontWeight = FontWeight.Black, color = MaterialTheme.colorScheme.onSurface.copy(alpha = dim), lineHeight = 48.sp)
            Text(
                listOfNotNull(a.label.ifBlank { null }, daysText(a.days)).joinToString(" · "),
                fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface.copy(alpha = dim),
            )
            Text("${a.questions} soal · ${a.sound.label.substringBefore(" (")}", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = dim))
        }
        Switch(checked = a.enabled, onCheckedChange = onToggle)
    }
}

/* ======================= editor ======================= */

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
private fun AlarmEditor(initial: Alarm, isNew: Boolean, onDone: () -> Unit) {
    val ctx = LocalContext.current
    val data = remember { XiaobuData.get(ctx) }
    var a by remember { mutableStateOf(initial) }
    val time = rememberTimePickerState(initialHour = initial.hour, initialMinute = initial.minute, is24Hour = true)
    var questions by remember { mutableFloatStateOf(initial.questions.toFloat()) }

    val ringtoneLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            @Suppress("DEPRECATION")
            val uri: Uri? = res.data?.getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
            if (uri != null) {
                val title = runCatching { RingtoneManager.getRingtone(ctx, uri)?.getTitle(ctx) }.getOrNull()
                a = a.copy(sound = Sound.SYSTEM, ringtoneUri = uri.toString(), ringtoneTitle = title)
            }
        }
    }

    fun current() = a.copy(hour = time.hour, minute = time.minute, questions = questions.toInt())

    fun save(): Alarm {
        val na = current().copy(enabled = true)
        AlarmStore.save(ctx, na)
        val at = AlarmScheduler.schedule(ctx, na)
        Toast.makeText(ctx, if (at != null) "Alarm berbunyi ${untilText(at)} ⏰" else "Tersimpan, tapi izin \"Alarm tepat waktu\" belum aktif", Toast.LENGTH_LONG).show()
        return na
    }

    Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = onDone) { Text("← Kembali") }
            Spacer(Modifier.weight(1f))
            Text(if (isNew) "Alarm baru" else "Ubah alarm", fontWeight = FontWeight.Bold, fontSize = 18.sp)
        }

        Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
            TimePicker(
                state = time,
                colors = TimePickerDefaults.colors(),
                modifier = Modifier.widthIn(max = 420.dp),
            )
        }

        EditorSection("Ulangi") {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("Sekali" to emptySet(), "Setiap hari" to DAY_ORDER.toSet(), "Sen–Jum" to WEEKDAYS, "Akhir pekan" to WEEKEND).forEach { (label, set) ->
                    FilterChip(selected = a.days == set, onClick = { a = a.copy(days = set) }, label = { Text(label) })
                }
            }
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                DAY_ORDER.forEach { d ->
                    FilterChip(
                        selected = d in a.days,
                        onClick = { a = a.copy(days = if (d in a.days) a.days - d else a.days + d) },
                        label = { Text(DAY_SHORT.getValue(d)) },
                    )
                }
            }
        }

        OutlinedTextField(
            value = a.label, onValueChange = { a = a.copy(label = it.take(40)) },
            label = { Text("Nama alarm (opsional)") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
        )

        EditorSection("Soal untuk mematikan alarm") {
            Text("${questions.toInt()} soal harus dijawab benar", fontWeight = FontWeight.SemiBold)
            Slider(value = questions, onValueChange = { questions = it }, valueRange = 3f..20f, steps = 16)
            Text("Jawaban salah = soal ditambah satu.", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(Modifier.height(4.dp))
            Text("Jenis soal", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                QType.entries.forEach { t ->
                    FilterChip(
                        selected = t in a.types,
                        onClick = {
                            val n = if (t in a.types) a.types - t else a.types + t
                            if (n.isNotEmpty()) a = a.copy(types = n)
                        },
                        label = { Text("${t.emoji} ${t.label}") },
                    )
                }
            }
            Text("Level", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                data.levels.forEachIndexed { i, lv ->
                    if (data.countInLevel(i) > 0) {
                        FilterChip(
                            selected = i in a.levels,
                            onClick = {
                                val n = if (i in a.levels) a.levels - i else a.levels + i
                                if (n.isNotEmpty()) a = a.copy(levels = n)
                            },
                            label = { Text("${lv.emoji} ${lv.en}") },
                        )
                    }
                }
            }
            Text("Bahasa arti", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(MeaningLang.ID, MeaningLang.EN).forEach { l ->
                    FilterChip(selected = a.lang == l, onClick = { a = a.copy(lang = l) }, label = { Text(l.label) })
                }
            }
        }

        EditorSection("Suara & getar") {
            Text("Volume selalu dipaksa MAKSIMAL dan tidak bisa dikecilkan sampai soal selesai.", fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Sound.entries.forEach { s ->
                val selected = a.sound == s
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(14.dp))
                        .background(if (selected) MaterialTheme.colorScheme.secondaryContainer else Color.Transparent)
                        .clickable {
                            if (s == Sound.SYSTEM) {
                                ringtoneLauncher.launch(
                                    Intent(RingtoneManager.ACTION_RINGTONE_PICKER)
                                        .putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_ALARM)
                                        .putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, "Nada alarm")
                                        .putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, false)
                                        .putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, a.ringtoneUri?.let(Uri::parse)),
                                )
                            } else {
                                a = a.copy(sound = s)
                            }
                        }
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(if (selected) "🔘" else "⚪️")
                    Spacer(Modifier.size(10.dp))
                    Column {
                        Text(s.label, fontWeight = FontWeight.SemiBold)
                        if (s == Sound.SYSTEM && a.ringtoneTitle != null) Text(a.ringtoneTitle!!, fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth().clickable { a = a.copy(vibrate = !a.vibrate) }) {
                Column(Modifier.weight(1f)) {
                    Text("Getar kuat", fontWeight = FontWeight.SemiBold)
                    Text("Getar maksimal tanpa henti selama alarm bunyi", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Switch(checked = a.vibrate, onCheckedChange = { a = a.copy(vibrate = it) })
            }
            Text("Berhenti sendiri kalau tidak diselesaikan setelah", fontWeight = FontWeight.SemiBold)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(30 to "30 mnt", 60 to "1 jam", 120 to "2 jam", 0 to "Tidak pernah").forEach { (m, label) ->
                    FilterChip(selected = a.autoStopMin == m, onClick = { a = a.copy(autoStopMin = m) }, label = { Text(label) })
                }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
            FilledTonalButton(
                onClick = {
                    val na = save()
                    AlarmService.start(ctx, na.id, test = true)
                },
                modifier = Modifier.weight(1f).height(52.dp),
            ) { Text("🔔 Uji sekarang") }
            Button(onClick = { save(); onDone() }, modifier = Modifier.weight(1f).height(52.dp)) { Text("Simpan", fontWeight = FontWeight.Bold) }
        }
        if (!isNew) {
            OutlinedButton(
                onClick = {
                    AlarmScheduler.cancel(ctx, initial.id)
                    AlarmStore.delete(ctx, initial.id)
                    onDone()
                },
                modifier = Modifier.fillMaxWidth(),
            ) { Text("Hapus alarm", color = MaterialTheme.colorScheme.error) }
        }
        Text(
            "Saat alarm bunyi: kuis menutupi layar kunci, tombol volume & kembali dikunci, dan kalau kamu kabur ke aplikasi lain kuisnya muncul lagi. Panggilan darurat & SOS (tekan tombol samping 5x) tetap bisa dipakai.",
            fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun EditorSection(title: String, content: @Composable () -> Unit) {
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(MaterialTheme.colorScheme.surface).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, fontSize = 17.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
        content()
    }
}
