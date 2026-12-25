package fr.applisport.ui

import androidx.compose.animation.*
import androidx.compose.animation.core.*
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.*
import androidx.compose.foundation.shape.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.draw.*
import androidx.compose.ui.graphics.*
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.*
import fr.applisport.donnees.*

import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue

/** Liste des séances enregistrées. */
@Composable
fun PageSeances() {
    val p = LocalPilote.current
    val e = p.etat
    val q = simple(p.chercheSeance.trim())
    val g = p.muscleSeance
    val liste = e.tpls.filter { t -> (q.isEmpty() || q in simple("${t.nom} ${t.items.joinToString(" ") { p.r.ex(it.ex).nom }}")) && (g.isEmpty() || t.items.any { p.r.groupe(it.ex) == g }) }
        .let { l -> if (g.isEmpty()) l else l.sortedByDescending { t -> t.items.count { p.r.groupe(it.ex) == g } } }
    PageListe({ GrandTitre("Séances", it) }, pied = { BoutonLarge("Créer une séance", true, icone = Ic.PLUS, f = p::nouvelle) }) {
        if (e.tpls.isNotEmpty()) item(key = "filtres") {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Recherche(p.chercheSeance, "Rechercher une séance ou un exercice", "Rechercher une séance", Modifier.padding(horizontal = 20.dp)) { p.chercheSeance = it }
                Puces {
                    Puce("Tous les muscles", g.isEmpty()) { p.muscleSeance = "" }
                    for (x in p.c.groupes) if (e.tpls.any { t -> t.items.any { p.r.groupe(it.ex) == x.id } }) Puce(x.nom, g == x.id) { p.muscleSeance = if (g == x.id) "" else x.id }
                }
                LegendeBarre(p.c, p.r.ordonnes(e.tpls.flatMap { t -> t.items.map { p.r.groupe(it.ex) } }))
                if ((q.isNotEmpty() || g.isNotEmpty()) && liste.isNotEmpty()) Discret(pluriel(liste.size, "séance") + if (g.isNotEmpty()) " pour ${p.c.groupe(g)!!.a}" else "", Modifier.padding(horizontal = 20.dp))
            }
        }
        if (liste.isEmpty()) item(key = "vide") {
            Discret(if (e.tpls.isEmpty()) "Aucune séance enregistrée. Créez-en une : chaque exercice y ajoute un disque à la barre." else "Aucune séance ne correspond.", Modifier.padding(20.dp, 14.dp), 16.sp)
        }
        items(liste, { it.id }) { t ->
            Column(Modifier.animateItem().padding(horizontal = 20.dp)) {
                Row(Modifier.padding(vertical = 15.dp), Arrangement.spacedBy(12.dp)) {
                    Column(Modifier.weight(1f).appui(tasse = .985f) { p.edite(t.id) }) {
                        Fort(t.nom, taille = 18.sp)
                        Discret(if (t.items.isEmpty()) "Aucun exercice" else p.r.groupes(t.items))
                        Discret(pluriel(t.items.size, "exercice") + (p.r.derniereFaite(e, t.id)?.let { ", " + relatif(it) } ?: ""))
                        BarreModele(p, t.items, .72f, 14, 220, Modifier.padding(top = 9.dp))
                    }
                    Bouton("Démarrer", dit = "Démarrer ${t.nom}") { p.demarre(t.id) }
                }
                Trait()
            }
        }
    }
}

/** Création ou modification d'une séance enregistrée. */
@Composable
fun PageEditeur() {
    val p = LocalPilote.current
    val b = dernier(p.brouillon) ?: return
    val etat = rememberLazyListState()
    val n = b.items.size
    var avant by remember { mutableIntStateOf(n) }
    LaunchedEffect(n) { if (n > avant) etat.animateScrollToItem(n + 1); avant = n }
    PageListe({ BarreTitre(if (b.id != null) "Modifier la séance" else "Nouvelle séance", it) }, etat, pied = {
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Bouton("Exercice", Modifier.weight(1f), grand = true, icone = Ic.PLUS, dit = "Ajouter un exercice", f = p::ajouteAuBrouillon)
            Bouton("Enregistrer", Modifier.weight(1.25f), principal = true, grand = true, f = p::enregistre)
        }
    }) {
        item(key = "nom") {
            Column(Modifier.padding(horizontal = 20.dp)) {
                Champ("Nom de la séance", b.nom, "Ex. Haut du corps") { v -> p.brouillon = p.brouillon?.copy(nom = v) }
                if (n > 0) Row(Modifier.fillMaxWidth().padding(top = 16.dp, bottom = 12.dp), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    BarreModele(p, b.items, 1f, 19, 250)
                    Discret(pluriel(b.items.sumOf { it.sets }, "série"))
                } else Discret("Aucun exercice pour l'instant. Ajoutez-les dans l'ordre de passage, avec les séries, les répétitions et la charge prévues.", Modifier.padding(vertical = 14.dp), 16.sp)
            }
        }
        itemsIndexed(b.items, { k, _ -> b.cles[k] }) { k, x -> Carte(p, b, k, x, Modifier.animateItem()) }
        if (b.id != null) item(key = "supprime") {
            Bouton("Supprimer la séance", Modifier.fillMaxWidth().padding(20.dp, 12.dp), alerte = true) {
                p.feuille = Feuille.Confirme("Supprimer « ${b.nom} » ?", "L'historique des séances déjà faites est conservé.", "Supprimer", p::supprimeModele)
            }
        }
    }
}

@Composable
private fun Carte(p: Pilote, b: Brouillon, k: Int, x: ModeleExo, modifier: Modifier) {
    val e = p.r.ex(x.ex)
    val pos = p.r.rangDe(b.items, k)
    Row(modifier.padding(20.dp, 5.dp).fillMaxWidth().clip(RoundedCornerShape(22.dp)).background(mele(couleurDe(e.groupe), coul.fond, .26f)).padding(16.dp, 14.dp, 4.dp, 10.dp)) {
        Column(Modifier.weight(1f)) {
            Fort(e.nom, taille = 17.sp)
            Texte("${ord(pos)} exercice pour ${p.c.groupe(e.groupe)!!.a}", taille = 14.5.sp)
            val u = p.r.memeRang(p.etat, x.ex, pos)
            val l = p.r.derniere(p.etat, x.ex)
            if (u != null) {
                val t = p.r.meilleure(u.fait.sets, x.ex)
                Texte(riche("${cap(relatif(u.at))}, même position : **${p.r.series(u.fait.sets, x.ex)}**"), taille = 14.5.sp, hauteur = 1.35f)
                if (t.kg != x.kg) Lien("Reprendre ${if (t.kg != 0.0) p.r.charge(t.kg, x.ex) else "0${NB}kg"}") { p.regle(k, x.copy(kg = t.kg)) }
            } else Texte(if (l != null) "Jamais fait en ${ordF(pos)} position. En ${ordF(l.fait.pos)} position (${relatif(l.at)}) : ${p.r.series(l.fait.sets, x.ex)}" else "Jamais fait", taille = 14.5.sp, hauteur = 1.35f)
            Row(Modifier.padding(top = 9.dp), Arrangement.spacedBy(7.dp)) {
                Case("Séries", num(x.sets), false, Modifier.weight(1f)) { p.regle(k, x.copy(sets = maxOf(1, lisNombre(it).toInt()).coerceAtMost(20))) }
                Case(if (e.duree) "Secondes" else "Reps", num(x.reps), false, Modifier.weight(1f)) { p.regle(k, x.copy(reps = maxOf(1, lisNombre(it).toInt()))) }
                Case(if (e.assiste) "Aide (kg)" else "Kg", num(x.kg), true, Modifier.weight(1f)) { p.regle(k, x.copy(kg = lisNombre(it))) }
            }
        }
        Column {
            BoutonIcone(Ic.HAUT, "Monter", actif = k > 0) { p.deplace(k, -1) }
            BoutonIcone(Ic.BAS, "Descendre", actif = k < b.items.size - 1) { p.deplace(k, 1) }
            BoutonIcone(Ic.CROIX, "Retirer") { p.ote(k) }
        }
    }
}

/** Petite case de nombre : tout est sélectionné quand on la touche. */
@Composable
private fun Case(libelle: String, valeur: String, decimal: Boolean, modifier: Modifier, change: (String) -> Unit) {
    val c = coul
    var v by remember { mutableStateOf(TextFieldValue(valeur)) }
    var actif by remember { mutableStateOf(false) }
    LaunchedEffect(valeur, actif) { if (!actif && v.text != valeur) v = TextFieldValue(valeur) }
    LaunchedEffect(actif) { if (actif) v = v.copy(selection = TextRange(0, v.text.length)) }
    Column(modifier, Arrangement.spacedBy(3.dp)) {
        Texte(libelle, Modifier.clearAndSetSemantics { }, 14.sp, lignes = 1)
        BasicTextField(
            v, { n -> val t = n.text != v.text; v = n; if (t) change(n.text) },
            Modifier.fillMaxWidth().clip(RoundedCornerShape(13.dp)).background(c.fond).heightIn(min = 46.dp).padding(4.dp, 10.dp).onFocusChanged { actif = it.isFocused }.semantics { contentDescription = libelle },
            singleLine = true, textStyle = TextStyle(c.encre, 19.sp, Gras, fontFamily = Figtree, textAlign = TextAlign.Center), cursorBrush = SolidColor(c.encre),
            keyboardOptions = KeyboardOptions(keyboardType = if (decimal) KeyboardType.Decimal else KeyboardType.Number, imeAction = ImeAction.Done),
        )
    }
}
