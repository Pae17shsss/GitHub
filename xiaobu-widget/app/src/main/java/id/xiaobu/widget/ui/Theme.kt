package id.xiaobu.widget.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import id.xiaobu.widget.data.Word
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob

/** Cakupan kerja yang tetap jalan walau layar ditutup (untuk memperbarui widget). */
val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

object XB {
    val pink = Color(0xFFD9577A)
    val plum = Color(0xFF5B4D8A)
    val lightTones = listOf(Color(0xFF3D7FE0), Color(0xFF1E9C6E), Color(0xFFC8820E), Color(0xFFE04F69), Color(0xFF8F89A8))
    val darkTones = listOf(Color(0xFF8AB8FF), Color(0xFF5FD3A5), Color(0xFFF0B84A), Color(0xFFFF8FA3), Color(0xFFB4AECB))
    val lightGradient = listOf(Color(0xFFF3ECFF), Color(0xFFFFF1EA))
    val darkGradient = listOf(Color(0xFF241D44), Color(0xFF2F2142))
}

fun pinyinText(word: Word, dark: Boolean): AnnotatedString = buildAnnotatedString {
    val tones = if (dark) XB.darkTones else XB.lightTones
    word.syllables.forEachIndexed { i, s ->
        withStyle(SpanStyle(color = tones[word.tone(i) - 1])) { append(s) }
        if (i < word.syllables.lastIndex) append(" ")
    }
}

@Composable
fun XiaobuTheme(content: @Composable () -> Unit) {
    val dark = isSystemInDarkTheme()
    val scheme = if (dark) {
        darkColorScheme(
            primary = Color(0xFFFFB3C6), onPrimary = Color(0xFF4A1426),
            primaryContainer = Color(0xFF6A3A4C), onPrimaryContainer = Color(0xFFFFD9E2),
            secondary = Color(0xFFC7B8FF), onSecondary = Color(0xFF2A2250),
            secondaryContainer = Color(0xFF4A3F80), onSecondaryContainer = Color(0xFFF1EDFF),
            background = Color(0xFF1D1933), onBackground = Color(0xFFF1EDFF),
            surface = Color(0xFF262043), onSurface = Color(0xFFF1EDFF),
            surfaceVariant = Color(0xFF332B57), onSurfaceVariant = Color(0xFFBDB5DE),
            surfaceContainer = Color(0xFF2A2349), surfaceContainerHigh = Color(0xFF332B57),
            outline = Color(0xFF6E6794), outlineVariant = Color(0xFF433B6A),
        )
    } else {
        lightColorScheme(
            primary = XB.pink, onPrimary = Color.White,
            primaryContainer = Color(0xFFFFD9E2), onPrimaryContainer = Color(0xFF4A1426),
            secondary = XB.plum, onSecondary = Color.White,
            secondaryContainer = Color(0xFFE6DEFF), onSecondaryContainer = Color(0xFF2A2250),
            background = Color(0xFFF6F1FF), onBackground = Color(0xFF2F2A45),
            surface = Color.White, onSurface = Color(0xFF2F2A45),
            surfaceVariant = Color(0xFFEDE7FF), onSurfaceVariant = Color(0xFF6C6688),
            surfaceContainer = Color(0xFFFBF8FF), surfaceContainerHigh = Color(0xFFF3EEFF),
            outline = Color(0xFFB7B0D1), outlineVariant = Color(0xFFE2DCF5),
        )
    }
    MaterialTheme(colorScheme = scheme, content = content)
}
