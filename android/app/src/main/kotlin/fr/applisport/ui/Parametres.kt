package fr.applisport.ui

import android.content.ActivityNotFoundException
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

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.selection.toggleable
import androidx.compose.ui.platform.LocalContext
import fr.applisport.BuildConfig
import fr.applisport.systeme.MiseAJour
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.time.LocalDate

@Composable
private fun LigneVers(titre: String, texte: String, trait: Boolean = true, f: () -> Unit) = Column {
    Row(Modifier.fillMaxWidth().appui(tasse = .985f, f = f).padding(20.dp, 15.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) { Fort(titre, taille = 18.sp); Discret(texte) }
        Icone(Ic.SUITE)
    }
    if (trait) Trait(Modifier.padding(horizontal = 20.dp))
}

@Composable
fun PageParametres() {
    val p = LocalPilote.current
    val e = p.etat
    val x = LocalContext.current
    val fil = rememberCoroutineScope()
    val exporte = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { u ->
        if (u != null) fil.launch {
            val texte = Sauvegarde.ecris(p.etat, BuildConfig.VERSION_NAME, System.currentTimeMillis())
            val ok = withContext(Dispatchers.IO) { runCatching { x.contentResolver.openOutputStream(u, "wt")!!.use { it.write(texte.toByteArray()) } }.isSuccess }
            if (ok) { p.depot.change { it.copy(saved = System.currentTimeMillis()) }; p.dit("Sauvegarde exportée") } else p.dit("La sauvegarde n'a pas pu être écrite")
        }
    }
    // quelques téléphones n'ont pas le sélecteur de fichiers d'Android
    fun fichiers(f: () -> Unit) = try { f() } catch (e: ActivityNotFoundException) { p.dit("Ce téléphone n'a pas de sélecteur de fichiers.") }
    val importe = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u -> if (u != null) fil.launch { p.recoit(lisFichier(x, u)) } }
    PageListe({ BarreTitre("Paramètres", it) }) {
        item {
            val rg = e.reglages.size
            LigneVers("Ma salle", "${p.c.materiel.count { it.id !in e.absent }} équipements sur ${p.c.materiel.size}, ${p.c.exercices.count { p.r.faisable(e, it) }} exercices faisables sur ${p.c.exercices.size}") { p.va(Page.Salle) }
            LigneVers("Mes réglages", if (rg > 0) "Réglages notés pour ${pluriel(rg, "exercice")}" else "Hauteur du siège, prises, poulie, inclinaison…") { p.va(Page.Reglages) }
            LigneVers("Prénom", e.nom.orEmpty().ifEmpty { "Pour vous saluer sur l'accueil" }, false) { p.feuille = Feuille.Prenom(false) }
        }
        item {
            Column(Modifier.padding(20.dp, 20.dp, 20.dp, 0.dp).fillMaxWidth().clip(RoundedCornerShape(26.dp)).background(coul.doux).padding(18.dp), Arrangement.spacedBy(10.dp)) {
                Texte("Récupération visée", taille = 21.sp, poids = Gras)
                Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween, Alignment.CenterVertically) {
                    Bouton("−15${NB}s", fond = coul.fond, dit = "Moins 15 secondes") { p.recup(-15) }
                    Texte(mmss(e.rest), taille = 44.sp, police = Chiffres, poids = FontWeight(640), hauteur = 1f)
                    Bouton("+15${NB}s", fond = coul.fond, dit = "Plus 15 secondes") { p.recup(15) }
                }
                Discret("Le téléphone vibre une fois ce temps atteint, même écran éteint.")
            }
        }
        item {
            Column(Modifier.padding(horizontal = 20.dp)) {
                TitreSection("Tenue du personnage")
                ChoixTenue(Modifier.padding(top = 8.dp))
            }
        }
        item { MiseAJour() }
        item {
            Column(Modifier.padding(horizontal = 20.dp)) {
                TitreSection("Mes données")
                val nh = e.hist.size
                Discret(
                    (if (nh > 0) "${pluriel(nh, "séance")} dans l'historique depuis le ${dateLongue(e.hist.last().at)}" else "Historique vide") + ", ${pluriel(e.tpls.size, "séance")} enregistrée${if (e.tpls.size > 1) "s" else ""}, ${pluriel(e.favs.size, "favori")}.",
                    taille = 16.sp,
                )
                Discret("Tout est gardé sur ce téléphone, avec le détail de chaque série. Exportez une sauvegarde de temps en temps pour ne rien perdre et pour retrouver vos données sur un autre appareil.", Modifier.padding(top = 8.dp), 16.sp)
                Discret("Pour reprendre vos séances de l'appli web : dans ses Paramètres, touchez Exporter, puis choisissez Appli Sport ou enregistrez le fichier et restaurez-le ici.", Modifier.padding(top = 8.dp), 16.sp)
                e.saved?.let { Discret("Dernière sauvegarde exportée ${relatif(it)}.", Modifier.padding(top = 8.dp), 16.sp) }
                Row(Modifier.padding(top = 14.dp), Arrangement.spacedBy(10.dp)) {
                    Bouton("Exporter", Modifier.weight(1f), icone = Ic.ENREGISTRE) { fichiers { exporte.launch("appli-sport-sauvegarde-${LocalDate.now()}.json") } }
                    Bouton("Restaurer", Modifier.weight(1f), icone = Ic.CHARGE) { fichiers { importe.launch(arrayOf("application/json", "text/plain", "application/octet-stream")) } }
                }
                Bouton("Tout effacer", Modifier.fillMaxWidth().padding(top = 12.dp), alerte = true) {
                    p.feuille = Feuille.Confirme("Tout effacer ?", "Séances enregistrées, historique, favoris, réglages et prénom seront supprimés de ce téléphone. Le matériel coché pour votre salle reste. Exportez d'abord une sauvegarde si vous voulez pouvoir les retrouver.", "Tout effacer", p::efface)
                }
                Discret("Appli Sport, version ${BuildConfig.VERSION_NAME}", Modifier.fillMaxWidth().padding(top = 24.dp), aligne = TextAlign.Center)
                Discret("Personnage : MakeHuman (CC0). Muscles d'après BodyParts3D, © The Database Center for Life Science, CC BY 4.0, modifiés.", Modifier.fillMaxWidth().padding(top = 8.dp), 13.sp, TextAlign.Center)
            }
        }
    }
}

/** Texte d'un fichier choisi ou partagé ; null s'il est illisible ou démesuré. */
suspend fun lisFichier(x: Context, u: Uri): String? = withContext(Dispatchers.IO) {
    runCatching {
        x.contentResolver.openInputStream(u)!!.use { f ->
            val max = 50_000_000
            val o = java.io.ByteArrayOutputStream()
            val t = ByteArray(65536)
            while (true) { val n = f.read(t); if (n < 0) break; o.write(t, 0, n); check(o.size() < max) }
            o.toString("UTF-8")
        }
    }.getOrNull()
}

/** Fichier reçu d'une autre appli (partage de l'export de l'appli web). */
fun fichierRecu(i: Intent?): Uri? = when (i?.action) {
    Intent.ACTION_VIEW -> i.data
    Intent.ACTION_SEND -> if (android.os.Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java) else @Suppress("DEPRECATION") i.getParcelableExtra(Intent.EXTRA_STREAM)
    else -> null
}

/** Version installée et nouvelle version à télécharger. */
@Composable
private fun MiseAJour() {
    val x = LocalContext.current
    val m = remember { MiseAJour.de(x) }
    LaunchedEffect(Unit) { m.cherche(false) }
    Column(Modifier.padding(horizontal = 20.dp)) {
        TitreSection("Mises à jour")
        when (val s = m.etat) {
            is MiseAJour.Etat.Rien -> Discret(if (s.verifiee != null) "Vous avez la dernière version (${BuildConfig.VERSION_NAME}), vérifiée ${relatif(s.verifiee)}." else "Version ${BuildConfig.VERSION_NAME}.", taille = 16.sp)
            MiseAJour.Etat.Cherche -> Discret("Recherche d'une nouvelle version…", taille = 16.sp)
            is MiseAJour.Etat.Prete -> {
                Texte(riche("**Version ${s.v.nom}** disponible, ${num(Math.round(s.v.taille / 1e5) / 10.0)}${NB}Mo."))
                if (s.v.nouveautes.isNotBlank()) Discret(s.v.nouveautes, Modifier.padding(top = 4.dp), 16.sp)
            }
            is MiseAJour.Etat.Telecharge -> {
                Discret("Téléchargement : ${(s.part * 100).toInt()}${NB}%", taille = 16.sp)
                Box(Modifier.padding(top = 10.dp).fillMaxWidth().height(9.dp).clip(CircleShape).background(coul.doux)) { Box(Modifier.fillMaxHeight().fillMaxWidth(s.part.coerceIn(0f, 1f)).clip(CircleShape).background(coul.action)) }
            }
            is MiseAJour.Etat.Autorise -> Texte("Android demande votre accord, une seule fois : autorisez Appli Sport à installer des applications, puis revenez ici.")
            is MiseAJour.Etat.Installe -> Discret("Installation… Confirmez si Android le demande. L'appli se ferme ensuite : rouvrez-la pour continuer.", taille = 16.sp)
            is MiseAJour.Etat.Echec -> Discret(s.raison, taille = 16.sp)
        }
        val s = m.etat
        Bouton(
            when (s) { is MiseAJour.Etat.Prete -> "Télécharger et installer"; is MiseAJour.Etat.Telecharge -> "Annuler"; is MiseAJour.Etat.Autorise -> "Ouvrir le réglage"; else -> "Chercher une mise à jour" },
            Modifier.fillMaxWidth().padding(top = 12.dp), principal = s is MiseAJour.Etat.Prete || s is MiseAJour.Etat.Autorise, actif = s != MiseAJour.Etat.Cherche && s !is MiseAJour.Etat.Installe,
        ) { when (s) { is MiseAJour.Etat.Prete -> m.installe(s.v); is MiseAJour.Etat.Telecharge -> m.annule(); is MiseAJour.Etat.Autorise -> m.autorise(); else -> m.cherche(true) } }
    }
}

@Composable
fun PageSalle() {
    val p = LocalPilote.current
    val e = p.etat
    PageListe({ BarreTitre("Ma salle", it) }) {
        item {
            Column(Modifier.padding(horizontal = 20.dp)) {
                Discret("Décochez le matériel absent de votre salle : les exercices qui en ont besoin ne vous seront plus proposés.", Modifier.padding(top = 2.dp, bottom = 14.dp), 15.sp)
                Row(verticalAlignment = Alignment.Bottom, horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Texte("${p.c.exercices.count { p.r.faisable(e, it) }}", taille = 58.sp, police = Chiffres, poids = FontWeight(640), hauteur = 1f)
                    Column(Modifier.padding(bottom = 6.dp)) { Fort("exercices faisables"); Texte("sur ${p.c.exercices.size}") }
                }
            }
        }
        for ((cat, nom) in p.c.rubriques) {
            item(key = "r-$cat") { TitreSection(nom, Modifier.padding(horizontal = 20.dp)) }
            items(p.c.materiel.filter { it.rubrique == cat }, { it.id }) { q ->
                val la = q.id !in e.absent
                val noms = remember(q.id) { p.c.exercices.filter { q.id in it.besoin.flatten() }.map { it.nom } }
                Row(
                    Modifier.fillMaxWidth().toggleable(la, role = androidx.compose.ui.semantics.Role.Switch) { p.coche(q.id) }.padding(20.dp, 15.dp),
                    Arrangement.spacedBy(14.dp), Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) { Fort(q.nom); Discret(if (noms.size > 3) "${noms.take(2).joinToString(", ")} et ${noms.size - 2} autres" else noms.joinToString(", ")) }
                    Interrupteur(la)
                }
                Trait(Modifier.padding(horizontal = 20.dp))
            }
        }
    }
}

@Composable
fun PageReglages() {
    val p = LocalPilote.current
    val e = p.etat
    PageListe({ BarreTitre("Mes réglages", it) }) {
        item { Discret("Notez le réglage que vous utilisez d'habitude : il s'affiche à côté du matériel sur la fiche de l'exercice et pendant la séance.", Modifier.padding(20.dp, 2.dp, 20.dp, 6.dp), 15.sp) }
        for (g in p.c.groupes) {
            val l = p.c.exercices.filter { it.groupe == g.id && it.reglages.isNotEmpty() && p.r.faisable(e, it) }
            if (l.isEmpty()) continue
            item(key = "g-${g.id}") { TitreSection(g.nom, Modifier.padding(horizontal = 20.dp)) }
            items(l, { it.id }) { x ->
                val rs = p.r.reglages(e, x.id)
                Row(Modifier.fillMaxWidth().appui(tasse = .985f) { p.feuille = Feuille.Reglages(x.id) }.padding(20.dp, 9.dp), Arrangement.spacedBy(14.dp), Alignment.CenterVertically) {
                    Vignette(x.id, x.groupe)
                    Column(Modifier.weight(1f)) {
                        Fort(x.nom)
                        Discret(p.r.materielCourt(e, x))
                        if (rs.isNotEmpty()) Fort(rs, taille = 14.5.sp) else Discret("À noter : " + x.reglages.joinToString(", ") { p.c.reglages.getValue(it).court.lowercase() })
                    }
                }
            }
        }
    }
}
