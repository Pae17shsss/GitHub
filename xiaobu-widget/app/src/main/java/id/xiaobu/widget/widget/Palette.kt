package id.xiaobu.widget.widget

import androidx.compose.ui.graphics.Color
import androidx.glance.unit.ColorProvider
import id.xiaobu.widget.data.WidgetTheme
import androidx.glance.color.ColorProvider as dayNight

/** Warna widget. Semua latar memakai alfa supaya bisa dibuat transparan. */
class Pal(
    val card: ColorProvider,
    val ink: ColorProvider,
    val ink2: ColorProvider,
    val ink3: ColorProvider,
    val chip: ColorProvider,
    val button: ColorProvider,
    val accent: ColorProvider,
    val bubble: ColorProvider,
    val bubbleInk: ColorProvider,
    /** Warna nada 1–4 dan nada ringan (indeks 0–4), sama seperti di app Xiaobu. */
    val tones: List<ColorProvider>,
)

private data class Spec(
    val card: Color, val ink: Color, val ink2: Color, val ink3: Color,
    val chip: Color, val button: Color, val accent: Color,
    val bubble: Color, val bubbleInk: Color, val tones: List<Color>,
)

object Palettes {
    private val lightTones = listOf(0xFF3D7FE0, 0xFF1E9C6E, 0xFFC8820E, 0xFFE04F69, 0xFF8F89A8).map { Color(it) }
    private val darkTones = listOf(0xFF8AB8FF, 0xFF5FD3A5, 0xFFF0B84A, 0xFFFF8FA3, 0xFFB4AECB).map { Color(it) }

    private fun light(card: Color, accent: Color = Color(0xFFD9577A)) = Spec(
        card = card,
        ink = Color(0xFF2F2A45), ink2 = Color(0xFF575170), ink3 = Color(0xFF857F9E),
        chip = Color(0x1A2F2A45), button = Color(0x1F2F2A45), accent = accent,
        bubble = Color(0xF7FFFFFF), bubbleInk = Color(0xFF2F2A45), tones = lightTones,
    )

    private fun dark(card: Color, accent: Color = Color(0xFFFFB3C6)) = Spec(
        card = card,
        ink = Color(0xFFF7F4FF), ink2 = Color(0xFFD4CEF0), ink3 = Color(0xFFA9A2C9),
        chip = Color(0x29FFFFFF), button = Color(0x2EFFFFFF), accent = accent,
        bubble = Color(0xF7FFFFFF), bubbleInk = Color(0xFF2F2A45), tones = darkTones,
    )

    private fun Spec.fixed() = Pal(
        ColorProvider(card), ColorProvider(ink), ColorProvider(ink2), ColorProvider(ink3),
        ColorProvider(chip), ColorProvider(button), ColorProvider(accent),
        ColorProvider(bubble), ColorProvider(bubbleInk), tones.map { ColorProvider(it) },
    )

    private fun both(d: Spec, n: Spec) = Pal(
        dayNight(d.card, n.card), dayNight(d.ink, n.ink), dayNight(d.ink2, n.ink2), dayNight(d.ink3, n.ink3),
        dayNight(d.chip, n.chip), dayNight(d.button, n.button), dayNight(d.accent, n.accent),
        dayNight(d.bubble, n.bubble), dayNight(d.bubbleInk, n.bubbleInk),
        d.tones.zip(n.tones).map { (a, b) -> dayNight(a, b) },
    )

    fun of(theme: WidgetTheme, opacity: Int): Pal {
        val a = (opacity.coerceIn(0, 100)) / 100f
        return when (theme) {
            WidgetTheme.GLASS_LIGHT -> light(Color.White.copy(alpha = a)).fixed()
            WidgetTheme.GLASS_DARK -> dark(Color(0xFF1D1933).copy(alpha = a)).fixed()
            WidgetTheme.SAKURA -> light(Color(0xFFFFD6E2).copy(alpha = a), accent = Color(0xFFC93F68)).fixed()
            WidgetTheme.NIGHT -> dark(Color(0xFF231A4F).copy(alpha = a), accent = Color(0xFFFFD27A)).fixed()
            WidgetTheme.SYSTEM -> both(light(Color.White.copy(alpha = a)), dark(Color(0xFF1D1933).copy(alpha = a)))
        }
    }
}
