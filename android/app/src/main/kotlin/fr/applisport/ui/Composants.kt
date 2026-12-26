package fr.applisport.ui

import android.graphics.BitmapFactory
import android.util.LruCache
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import fr.applisport.donnees.Catalogue
import fr.applisport.donnees.Exercice
import fr.applisport.donnees.fr
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

val Sortie = CubicBezierEasing(.2f, .85f, .25f, 1f)
val R16 = RoundedCornerShape(16.dp)

// ---------- appuis ----------
/** Zone qui se tasse un peu sous le doigt. */
fun Modifier.appui(dit: String? = null, actif: Boolean = true, role: Role = Role.Button, tasse: Float = .96f, f: () -> Unit): Modifier = composed {
    val source = remember { MutableInteractionSource() }
    val presse by source.collectIsPressedAsState()
    val e by animateFloatAsState(if (presse) tasse else 1f, tween(160, easing = Sortie), label = "appui")
    scale(e).clickable(source, null, actif, dit, role, f)
}

// ---------- boutons ----------
@Composable
fun Bouton(
    texte: String, modifier: Modifier = Modifier, principal: Boolean = false, grand: Boolean = false, nu: Boolean = false, alerte: Boolean = false, actif: Boolean = true,
    icone: Ic? = null, fond: Color? = null, taille: TextUnit = if (!grand) 16.sp else if (principal) 19.sp else 18.sp, haut: Dp = if (grand) 58.dp else 48.dp, dit: String? = null, f: () -> Unit,
) {
    val c = coul
    val t = if (alerte) c.alerte else if (principal) c.surAction else c.encre
    Row(
        modifier.appui(actif = actif, f = f).then(if (dit != null) Modifier.semantics { contentDescription = dit } else Modifier)
            .clip(RoundedCornerShape(if (grand) 20.dp else 16.dp))
            .background(if (nu || alerte) Color.Transparent else fond ?: if (principal) c.action else c.doux)
            .heightIn(min = haut).padding(horizontal = if (grand) 12.dp else 16.dp, vertical = 6.dp),
        Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
    ) {
        if (icone != null) Icone(icone, couleur = t, trait = 2.6f)
        Texte(texte, taille = taille, couleur = t, poids = Gras, hauteur = 1.2f, aligne = TextAlign.Center)
    }
}

/** Bouton fait d'une seule icône : zone d'appui de 48 dp. */
@Composable
fun BoutonIcone(i: Ic, dit: String, modifier: Modifier = Modifier, actif: Boolean = true, couleur: Color = coul.encre, plein: Color? = null, trait: Float = 2f, f: () -> Unit) =
    Box(modifier.size(48.dp).appui(actif = actif, tasse = .86f, f = f).semantics { contentDescription = dit }, Alignment.Center) {
        Icone(i, couleur = if (actif) couleur else couleur.copy(alpha = .25f), plein = plein, trait = trait)
    }

@Composable
fun Etoile(favori: Boolean, modifier: Modifier = Modifier, f: () -> Unit) {
    val saut = remember { Animatable(1f) }
    var avant by remember { mutableStateOf(favori) }
    LaunchedEffect(favori) {
        if (favori && !avant) { saut.snapTo(.4f); saut.animateTo(1.25f, tween(240, easing = Sortie)); saut.animateTo(1f, tween(180)) }
        avant = favori
    }
    Box(modifier.size(48.dp).toggleable(favori, remember { MutableInteractionSource() }, null, role = Role.Switch) { f() }.semantics { contentDescription = "Favori" }, Alignment.Center) {
        Icone(Ic.ETOILE, Modifier.scale(saut.value), plein = if (favori) couleurDe("epaules") else null)
    }
}

@Composable
fun Lien(texte: String, modifier: Modifier = Modifier, taille: TextUnit = 14.5.sp, dit: String? = null, f: () -> Unit) = BoxLien(modifier, dit, f) {
    Texte(
        androidx.compose.ui.text.buildAnnotatedString {
            pushStyle(androidx.compose.ui.text.SpanStyle(textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline))
            append(fr(texte)); pop()
        },
        taille = taille, poids = Gras,
    )
}

@Composable
private fun BoxLien(modifier: Modifier, dit: String?, f: () -> Unit, contenu: @Composable () -> Unit) =
    Box(modifier.heightIn(min = 44.dp).appui(dit = dit, f = f), Alignment.CenterStart) { contenu() }

@Composable
fun Puce(texte: String, choisie: Boolean, modifier: Modifier = Modifier, icone: Ic? = null, haut: Dp = 44.dp, f: () -> Unit) {
    val c = coul
    val fond by animateColorAsState(if (choisie) c.action else c.doux, tween(200), label = "puce")
    val t by animateColorAsState(if (choisie) c.surAction else c.encre, tween(200), label = "texte")
    val source = remember { MutableInteractionSource() }
    Row(
        modifier.clip(RoundedCornerShape(14.dp)).background(fond).selectable(choisie, source, null, role = Role.Button, onClick = f).heightIn(min = haut).padding(horizontal = 14.dp),
        Arrangement.spacedBy(6.dp), Alignment.CenterVertically,
    ) {
        if (icone != null) couleurDe("epaules").let { j -> Icone(icone, taille = 18.dp, couleur = if (choisie) j else t, plein = if (choisie) j else null) }
        Texte(texte, taille = 15.sp, couleur = t, poids = FontWeight(550), lignes = 1)
    }
}

/** Rangée de pastilles qui défile jusqu'aux bords de l'écran. */
@Composable
fun Puces(modifier: Modifier = Modifier, bord: Dp = 20.dp, contenu: @Composable RowScope.() -> Unit) =
    Row(modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(horizontal = bord), Arrangement.spacedBy(6.dp), content = contenu)

@Composable
fun Interrupteur(actif: Boolean, modifier: Modifier = Modifier) {
    val c = coul
    val x by animateDpAsState(if (actif) 23.dp else 3.dp, tween(240, easing = Sortie), label = "bascule")
    val f by animateColorAsState(if (actif) c.action else c.eteint, tween(200), label = "fond")
    val b by animateColorAsState(if (actif) c.surAction else Color.White, tween(200), label = "bouton")
    Box(modifier.size(52.dp, 32.dp).clip(CircleShape).background(f)) { Box(Modifier.offset(x, 3.dp).size(26.dp).clip(CircleShape).background(b)) }
}

// ---------- saisie ----------
@Composable
fun Recherche(valeur: String, exemple: String, dit: String, modifier: Modifier = Modifier, change: (String) -> Unit) {
    val c = coul
    var actif by remember { mutableStateOf(false) }
    val focus = LocalFocusManager.current
    Row(
        modifier.fillMaxWidth().heightIn(min = 52.dp).clip(R16).background(c.doux).then(if (actif) Modifier.border(2.5.dp, c.encre, R16) else Modifier).padding(start = 16.dp),
        Arrangement.spacedBy(10.dp), Alignment.CenterVertically,
    ) {
        Icone(Ic.CHERCHE, couleur = c.discret)
        BasicTextField(
            valeur, change, Modifier.weight(1f).padding(vertical = 14.dp).onFocusChanged { actif = it.isFocused }.semantics { contentDescription = dit }, singleLine = true,
            textStyle = TextStyle(c.encre, 16.sp, fontFamily = Figtree), cursorBrush = SolidColor(c.encre),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search), keyboardActions = KeyboardActions(onSearch = { focus.clearFocus() }),
            decorationBox = { champ -> Box { if (valeur.isEmpty()) Texte(exemple, couleur = c.discret, lignes = 1); champ() } },
        )
        if (valeur.isNotEmpty()) BoutonIcone(Ic.CROIX, "Effacer la recherche", couleur = c.discret) { change("") } else Spacer(Modifier.width(4.dp))
    }
}

@Composable
fun Champ(libelle: String, valeur: String, exemple: String, modifier: Modifier = Modifier, max: Int = 60, fin: () -> Unit = {}, change: (String) -> Unit) {
    val c = coul
    val focus = LocalFocusManager.current
    Column(modifier.fillMaxWidth(), Arrangement.spacedBy(5.dp)) {
        Discret(libelle, Modifier.clearAndSetSemantics { })
        BasicTextField(
            valeur, { if (it.length <= max) change(it) }, Modifier.fillMaxWidth().clip(R16).background(c.doux).padding(horizontal = 16.dp, vertical = 14.dp).semantics { contentDescription = libelle },
            singleLine = true, textStyle = TextStyle(c.encre, 18.sp, Gras, fontFamily = Figtree), cursorBrush = SolidColor(c.encre),
            keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences, imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { focus.clearFocus(); fin() }),
            decorationBox = { champ -> Box { if (valeur.isEmpty()) Texte(exemple, taille = 18.sp, couleur = c.discret, lignes = 1); champ() } },
        )
    }
}

@Composable
fun TitreSection(texte: String, modifier: Modifier = Modifier) = Texte(texte, modifier.padding(top = 30.dp, bottom = 4.dp).semantics { heading() }, 21.sp, poids = Gras, hauteur = 1.2f)

// ---------- images ----------
private val cache = object : LruCache<String, ImageBitmap>(48 * 1024 * 1024) {
    override fun sizeOf(k: String, b: ImageBitmap) = b.width * b.height * 4
}

@Composable
fun image(chemin: String): ImageBitmap? {
    val assets = LocalContext.current.applicationContext.assets
    val b by produceState(cache.get(chemin), chemin) {
        value = cache.get(chemin) ?: withContext(Dispatchers.IO) {
            try { assets.open(chemin).use { BitmapFactory.decodeStream(it) }?.asImageBitmap()?.also { cache.put(chemin, it) } } catch (_: java.io.IOException) { null }
        }
    }
    return b
}

/** Personnage 3D détouré (fig/, écrit par tools/vignettes.mjs). */
@Composable
fun Figure(id: String, grande: Boolean, modifier: Modifier = Modifier, place: Alignment = Alignment.Center) {
    val b = image("fig/${if (grande) "" else "p-"}$id.webp")
    if (b != null) Image(b, null, modifier, place, ContentScale.Fit) else Box(modifier)
}

@Composable
fun Vignette(id: String, groupe: String, modifier: Modifier = Modifier, taille: Dp = 78.dp, eteinte: Boolean = false) {
    val c = coul
    Box(
        modifier.size(taille).clip(RoundedCornerShape(taille * .23f)).background(mele(if (eteinte) Color(0xFFB4BCC8) else couleurDe(groupe), c.fond, if (c.sombre) .78f else .42f)).padding(taille * .04f),
        Alignment.Center,
    ) { Figure(id, false, Modifier.fillMaxSize().graphicsLayer { alpha = if (eteinte) .6f else 1f }) }
}

/** Gros plan d'un muscle. */
@Composable
fun VignetteMuscle(groupe: String, taille: Dp) = Box(Modifier.size(taille).clip(RoundedCornerShape(taille * .25f)).background(mele(couleurDe(groupe), coul.fond, if (coul.sombre) .24f else .42f))) {
    image("muscles/$groupe.webp")?.let { Image(it, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop) }
}

/** Mannequin de face ou de dos ; zones : zone, couleur, force. */
@Composable
private fun Vue(vue: String, zones: List<Triple<String, Color, Float>>, modifier: Modifier) {
    val corps = image("muscles/corps-$vue.webp")
    val calques = zones.map { image("muscles/$vue-${it.first}.webp") }
    Canvas(modifier.aspectRatio(268f / 520f).graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }) {
        val t = IntSize(size.width.roundToInt(), size.height.roundToInt())
        if (corps != null) drawImage(corps, dstSize = t)
        zones.forEachIndexed { i, z -> calques[i]?.let { drawImage(it, dstSize = t, alpha = z.third, colorFilter = ColorFilter.tint(z.second), blendMode = BlendMode.Multiply) } }
    }
}

@Composable
fun Corps(c: Catalogue, zones: List<Triple<String, Color, Float>>, dit: String, modifier: Modifier = Modifier) = Row(modifier.semantics(true) { contentDescription = dit }) {
    for (v in listOf("face", "dos")) Vue(v, zones.filter { it.first in c.calques.getValue(v) }, Modifier.weight(1f))
}

fun zonesDe(e: Exercice): List<Triple<String, Color, Float>> = couleurForte(e.groupe).let { f -> listOf(Triple(e.zone, f, 1f)) + e.zones2.map { Triple(it, f, .38f) } }

// ---------- barre chargée ----------
/** Un disque par exercice : couleur = muscle, hauteur = nombre de séries ; fait = false : contour seulement. */
data class Disque(val groupe: String, val series: Int, val fait: Boolean = true)

private val HAUTEURS = intArrayOf(16, 24, 32, 42, 52, 60)
fun hauteurDisque(n: Int) = HAUTEURS[n.coerceIn(0, 5)]

/**
 * k : échelle de la hauteur ; large : largeur d'un disque ; max : place disponible.
 * entree : les disques se posent l'un après l'autre quand cette valeur change.
 */
@Composable
fun Barre(disques: List<Disque>, modifier: Modifier = Modifier, k: Float = 1f, large: Int = 15, max: Int = 330, entree: Any? = null, ecart: Int = 30) {
    val w = max(5, min(large, floor((max - 46f) / max(1, disques.size)).toInt() - 4))
    val n = disques.size
    val total = 46 + n * w + (n - 1).coerceAtLeast(0) * 4
    val t = arrivee(entree, n, ecart)
    val c = coul
    Canvas(modifier.size(total.dp, (60 * k).dp)) {
        tige(c, 7f, 15f, 7f, 20f)
        disques.forEachIndexed { i, d -> disque(d, c, (26 + i * (w + 4)).dp.toPx(), w.dp.toPx(), (hauteurDisque(d.series) * k).dp.toPx(), 5.dp.toPx(), t?.let { pose(it.value, i, ecart) } ?: 1f) }
    }
}

/** La même en pleine largeur, pour la fin de séance. */
@Composable
fun BarreLarge(disques: List<Disque>, modifier: Modifier = Modifier) {
    val c = coul
    val t = arrivee(Unit, disques.size, 70)
    Canvas(modifier.fillMaxWidth().height(102.dp)) {
        tige(c, 12f, 24f, 12f, 38f)
        val g = 7.dp.toPx()
        val w = min(84.dp.toPx(), (size.width - 60.dp.toPx() - g * (disques.size - 1)) / max(1, disques.size))
        disques.forEachIndexed { i, d -> disque(d, c, 44.dp.toPx() + i * (w + g), w, (hauteurDisque(d.series) * 1.7f).dp.toPx(), min(14.dp.toPx(), w / 3), t?.let { pose(it.value, i, 70) } ?: 1f) }
    }
}

@Composable
private fun arrivee(cle: Any?, n: Int, ecart: Int): Animatable<Float, *>? {
    if (cle == null) return null
    val a = remember(cle) { Animatable(0f) }
    LaunchedEffect(cle) { delay(80); a.animateTo(500f + n * ecart, tween(500 + n * ecart, easing = LinearEasing)) }
    return a
}

private fun pose(ms: Float, i: Int, ecart: Int) = Sortie.transform(((ms - i * ecart) / 500f).coerceIn(0f, 1f))

private fun DrawScope.tige(c: Couleurs, h: Float, x: Float, l: Float, hc: Float) {
    val y = size.height / 2
    drawRoundRect(c.acier, Offset(0f, y - h.dp.toPx() / 2), Size(size.width, h.dp.toPx()), CornerRadius(4.dp.toPx()))
    drawRoundRect(c.acier2, Offset(x.dp.toPx(), y - hc.dp.toPx() / 2), Size(l.dp.toPx(), hc.dp.toPx()), CornerRadius(3.dp.toPx()))
}

private fun DrawScope.disque(d: Disque, c: Couleurs, x0: Float, w: Float, h: Float, r: Float, pose: Float) {
    if (pose <= 0f) return
    val x = x0 + (1 - pose) * 130.dp.toPx()
    val y = (size.height - h) / 2
    val co = couleurDe(d.groupe)
    val alpha = (pose * 1.7f).coerceAtMost(1f)
    if (d.fait) {
        drawRoundRect(mele(Nuit, co, .13f), Offset(x, y), Size(w, h), CornerRadius(r), alpha = alpha)
        drawRoundRect(co, Offset(x, y), Size(w - 3.dp.toPx(), h), CornerRadius(r), alpha = alpha)
    } else {
        val e = 2.5.dp.toPx()
        drawRoundRect(c.fond, Offset(x, y), Size(w, h), CornerRadius(r), alpha = alpha)
        drawRoundRect(co, Offset(x + e / 2, y + e / 2), Size(w - e, h - e), CornerRadius(r - e / 2), Stroke(e), alpha)
    }
}

/** Petit disque de couleur devant un nom de muscle ou d'exercice. */
@Composable
fun Point(groupe: String, modifier: Modifier = Modifier, haut: Dp = 17.dp) = Box(modifier.size(9.dp, haut).clip(RoundedCornerShape(3.dp)).background(couleurDe(groupe)))

// ---------- divers ----------
/** Garde la dernière valeur connue : une page qui s'en va ne se vide pas pendant son animation de sortie. */
@Composable
fun <T : Any> dernier(x: T?): T? {
    val m = remember { arrayOfNulls<Any>(1) }
    if (x != null) m[0] = x
    @Suppress("UNCHECKED_CAST")
    return m[0] as T?
}

/** Entrée en fondu, avec une légère montée. */
fun Modifier.monte(rang: Int = 0, cle: Any? = Unit): Modifier = composed {
    val a = remember(cle) { Animatable(0f) }
    LaunchedEffect(cle) { delay(rang.coerceAtMost(9) * 28L); a.animateTo(1f, tween(340, easing = Sortie)) }
    graphicsLayer { alpha = a.value; translationY = (1 - a.value) * 14.dp.toPx() }
}

@Composable
fun Trait(modifier: Modifier = Modifier, couleur: Color = coul.trait) = Box(modifier.fillMaxWidth().height(1.dp).background(couleur))

@Composable
fun Encadre(modifier: Modifier = Modifier, fond: Color = coul.doux, contenu: @Composable () -> Unit) =
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(18.dp)).background(fond).padding(PaddingValues(16.dp, 14.dp))) { contenu() }

/** Légende des couleurs : un petit disque et un nom par muscle, dans l'ordre donné. */
@Composable
fun Legende(c: Catalogue, groupes: List<String>, modifier: Modifier = Modifier) = FlowRow(modifier, Arrangement.spacedBy(14.dp), Arrangement.spacedBy(4.dp)) {
    for (g in groupes) Row(Modifier.semantics(true) { }, Arrangement.spacedBy(6.dp), Alignment.CenterVertically) { Point(g); Texte(c.groupe(g)?.court ?: "", taille = 14.5.sp) }
}

/** Légende des barres, en tête d'une liste de séances. */
@Composable
fun LegendeBarre(c: Catalogue, groupes: List<String>, modifier: Modifier = Modifier) =
    Column(modifier.padding(horizontal = 20.dp).fillMaxWidth().clip(R16).background(coul.doux).padding(14.dp, 12.dp)) {
        Legende(c, groupes)
    }
