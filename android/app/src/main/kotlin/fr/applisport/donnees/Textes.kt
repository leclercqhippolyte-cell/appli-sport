package fr.applisport.donnees

import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale

// Mise en forme des nombres, des durées et des dates, comme dans l'appli web.

const val NB = "\u00a0" // espace insécable
private val FR = Locale.FRANCE
private val nombre = DecimalFormat("#,##0.##", DecimalFormatSymbols(FR).apply { groupingSeparator = '\u00a0' })

fun num(n: Double): String = synchronized(nombre) { nombre.format(n) }
fun num(n: Int): String = num(n.toDouble())
fun kgf(n: Double): String = if (n != 0.0) "${num(n)}${NB}kg" else "PDC"
fun mmss(s: Int): String = maxOf(0, s).let { "${it / 60}:${(it % 60).toString().padStart(2, '0')}" }
fun ord(n: Int): String = if (n == 1) "1er" else "${n}e"
fun ordF(n: Int): String = if (n == 1) "1re" else "${n}e"
fun pluriel(n: Int, mot: String): String = "$n $mot${if (n > 1) "s" else ""}"
fun cap(s: String): String = s.replaceFirstChar { it.titlecase(FR) }
fun min1(s: String): String = s.replaceFirstChar { it.lowercase(FR) }

/** Nombre saisi au clavier (virgule ou point) ; 0 si ce n'en est pas un. */
fun lisNombre(s: String): Double = s.trim().replace(',', '.').replace(NB, "").let { t -> Regex("^\\d*\\.?\\d*").find(t)?.value?.toDoubleOrNull() ?: 0.0 }

/** Espaces insécables devant la ponctuation double et dans les guillemets. */
fun fr(s: String): String = s.replace(Regex(" ([:;!?»])"), "$NB$1").replace("« ", "«$NB")

fun jour(t: Long): LocalDate = Instant.ofEpochMilli(t).atZone(ZoneId.systemDefault()).toLocalDate()
private fun ecris(d: LocalDate, f: String) = d.format(DateTimeFormatter.ofPattern(f, FR))

/** « Sam. 14 nov. » */
fun dateCourte(t: Long): String = cap(ecris(jour(t), "EEE d MMM"))
/** « 14 novembre 2026 » */
fun dateLongue(t: Long): String = ecris(jour(t), "d MMMM yyyy")
/** « Vendredi 25 décembre » */
fun dateJour(d: LocalDate): String = cap(ecris(d, "EEEE d MMMM"))
fun dateMois(d: LocalDate): String = cap(ecris(d, "MMMM yyyy"))
fun jourMois(d: LocalDate): String = if (d.dayOfMonth == 1) "1er " + ecris(d, "MMMM") else ecris(d, "d MMMM")
fun moisCourt(d: LocalDate): String = ecris(d, "MMM")

/** « aujourd'hui », « hier », « il y a 3 jours », « le 14 nov. » */
fun relatif(t: Long, maintenant: Long = System.currentTimeMillis()): String {
    val n = ChronoUnit.DAYS.between(jour(t), jour(maintenant)).toInt()
    return when {
        n <= 0 -> "aujourd'hui"
        n == 1 -> "hier"
        n < 7 -> "il y a $n jours"
        else -> "le " + ecris(jour(t), "d MMM")
    }
}
