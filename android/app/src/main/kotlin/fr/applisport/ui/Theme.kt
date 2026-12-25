package fr.applisport.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import fr.applisport.R
import fr.applisport.donnees.fr

// Une couleur par muscle ; le bleu nuit est réservé au texte et aux actions (README, « Design (version 5) »).

val Nuit = Color(0xFF11213B)
private val NuitDoux = Color(0xFF2B3850)

class Couleurs(
    val sombre: Boolean, val fond: Color, val encre: Color, val discret: Color, val trait: Color, val doux: Color,
    /** Bouton principal et son texte. */
    val action: Color, val surAction: Color,
    val acier: Color, val acier2: Color, val alerte: Color, val eteint: Color,
) {
    /** Couleurs sur un champ de couleur : texte toujours foncé, thème sombre compris. */
    fun surChamp() = Couleurs(sombre, fond, Nuit, NuitDoux, Color(0x3311213B), Color(0x9EFFFFFF), Nuit, Color.White, acier, acier2, alerte, eteint)
}

private val Clair = Couleurs(
    false, Color.White, Nuit, Color(0xFF52617A), Color(0xFFDBE4EE), Color(0xFFEEF4FA), Nuit, Color.White,
    Color(0xFFAAB8C8), Color(0xFF7F90A4), Color(0xFFC01F33), Color(0xFFB9C6D4),
)
private val Sombre = Couleurs(
    true, Color(0xFF0E1829), Color(0xFFEEF3FA), Color(0xFFA7B5C9), Color(0xFF2A3A54), Color(0xFF1B2940), Color(0xFFEEF3FA), Nuit,
    Color(0xFF4D5F7A), Color(0xFF7688A3), Color(0xFFFF8B97), Color(0xFF4D5F7A),
)

private val Franches = mapOf(
    "pecs" to 0xFFFF8370, "dos" to 0xFF62B8FF, "epaules" to 0xFFFFCD38, "biceps" to 0xFFFFA24D, "triceps" to 0xFFFF9BC6, "quads" to 0xFF4AD496,
    "ischios" to 0xFFB4E04A, "fessiers" to 0xFFC7A6FF, "mollets" to 0xFF2FC4B2, "abdos" to 0xFF52DBE6,
).mapValues { Color(it.value) }
private val Fortes = mapOf(
    "pecs" to 0xFFEE3F26, "dos" to 0xFF0F7BE0, "epaules" to 0xFFEDA200, "biceps" to 0xFFF07A10, "triceps" to 0xFFEC4A94, "quads" to 0xFF12A865,
    "ischios" to 0xFF7FAE0C, "fessiers" to 0xFF8A55F0, "mollets" to 0xFF0A9C8B, "abdos" to 0xFF0AA5B8,
).mapValues { Color(it.value) }

fun couleurDe(groupe: String?): Color = Franches[groupe] ?: Color(0xFFC3D2E2)
fun couleurForte(groupe: String?): Color = Fortes[groupe] ?: Color(0xFF5B6B82)

/** Part [p] de [a] mélangée à [b]. */
fun mele(a: Color, b: Color, p: Float) = Color(a.red * p + b.red * (1 - p), a.green * p + b.green * (1 - p), a.blue * p + b.blue * (1 - p))

val LocalCouleurs = compositionLocalOf { Clair }
val coul: Couleurs @Composable get() = LocalCouleurs.current

@Composable
fun Theme(contenu: @Composable () -> Unit) = CompositionLocalProvider(LocalCouleurs provides if (isSystemInDarkTheme()) Sombre else Clair, content = contenu)

@Composable
fun SurChamp(contenu: @Composable () -> Unit) = CompositionLocalProvider(LocalCouleurs provides coul.surChamp(), content = contenu)

/** Revient aux couleurs de la page, à l'intérieur d'un champ de couleur. */
@Composable
fun SurFond(contenu: @Composable () -> Unit) = CompositionLocalProvider(LocalCouleurs provides if (coul.sombre) Sombre else Clair, content = contenu)

@OptIn(ExperimentalTextApi::class)
private fun variable(id: Int, poids: Int, vararg autres: FontVariation.Setting) =
    Font(id, FontWeight(poids), variationSettings = FontVariation.Settings(FontVariation.weight(poids), *autres))

val Figtree = FontFamily(listOf(400, 450, 500, 550, 620, 680, 700, 750).map { variable(R.font.figtree, it) })
val Chiffres = FontFamily(variable(R.font.anybody, 640, FontVariation.width(100f)))
val Gras = FontWeight(620)

/** Texte de l'appli ; les espaces insécables du français sont mises ici. */
@Composable
fun Texte(
    texte: String, modifier: Modifier = Modifier, taille: TextUnit = 16.sp, couleur: Color = coul.encre, poids: FontWeight = FontWeight.Normal,
    hauteur: Float = 1.4f, police: FontFamily = Figtree, aligne: TextAlign = TextAlign.Unspecified, lignes: Int = Int.MAX_VALUE, serre: Float = 0f,
) = Texte(AnnotatedString(fr(texte)), modifier, taille, couleur, poids, hauteur, police, aligne, lignes, serre)

@Composable
fun Texte(
    texte: AnnotatedString, modifier: Modifier = Modifier, taille: TextUnit = 16.sp, couleur: Color = coul.encre, poids: FontWeight = FontWeight.Normal,
    hauteur: Float = 1.4f, police: FontFamily = Figtree, aligne: TextAlign = TextAlign.Unspecified, lignes: Int = Int.MAX_VALUE, serre: Float = 0f,
) = BasicText(
    texte, modifier, maxLines = lignes, overflow = if (lignes == Int.MAX_VALUE) TextOverflow.Clip else TextOverflow.Ellipsis,
    style = TextStyle(
        color = couleur, fontSize = taille, fontWeight = poids, fontFamily = police, lineHeight = hauteur.em, textAlign = aligne, letterSpacing = serre.em,
        lineBreak = LineBreak.Paragraph, fontFeatureSettings = "tnum",
    ),
)

@Composable
fun Discret(texte: String, modifier: Modifier = Modifier, taille: TextUnit = 14.5.sp, aligne: TextAlign = TextAlign.Unspecified) =
    Texte(texte, modifier, taille, coul.discret, hauteur = 1.35f, aligne = aligne)

@Composable
fun Fort(texte: String, modifier: Modifier = Modifier, taille: TextUnit = 16.sp, lignes: Int = Int.MAX_VALUE) =
    Texte(texte, modifier, taille, poids = Gras, hauteur = 1.25f, lignes = lignes)

/** « **gras** » dans un texte courant. */
fun riche(texte: String, gras: SpanStyle = SpanStyle(fontWeight = Gras)): AnnotatedString = buildAnnotatedString {
    fr(texte).split("**").forEachIndexed { i, s ->
        if (i % 2 == 0) append(s) else { pushStyle(gras); append(s); pop() }
    }
}
