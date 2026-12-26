package fr.applisport.ui

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import fr.applisport.donnees.Depot
import fr.applisport.donnees.EnCours
import fr.applisport.donnees.Etat
import fr.applisport.donnees.Exercice
import fr.applisport.donnees.Filtre
import fr.applisport.donnees.Modele
import fr.applisport.donnees.ModeleExo
import fr.applisport.donnees.Regles
import fr.applisport.donnees.Sauvegarde
import fr.applisport.donnees.deplace
import fr.applisport.donnees.jourMois
import fr.applisport.donnees.lisNombre
import fr.applisport.donnees.num
import java.time.LocalDate
import kotlin.math.roundToInt

/** Choix d'un exercice : pour la séance en cours, une séance en édition, ou à la place d'un exercice d'une séance passée. */
enum class Choix { ENCOURS, MODELE, PASSE }

sealed interface Page {
    data object Accueil : Page
    data class Exercices(val choix: Choix?) : Page
    data class Fiche(val id: String, val choix: Choix?) : Page
    data object Seances : Page
    data object Editeur : Page
    data object EnCours : Page
    data object Suite : Page
    data object Fin : Page
    data object Historique : Page
    data object Parametres : Page
    data object Salle : Page
    data object Reglages : Page
}

/** Sens du passage d'une page à l'autre. */
enum class Sens { AVANT, ARRIERE, GAUCHE, DROITE, FOND }

class Message(val texte: String, val bouton: String?, val action: (() -> Unit)?)

/** Séance en cours d'édition. */
data class Brouillon(val id: String?, val nom: String, val items: List<ModeleExo>, /** Clés stables pour animer l'ordre. */ val cles: List<String>)

/** État de l'interface et actions ; vit aussi longtemps que l'appli. Tout se passe sur le fil d'affichage. */
class Pilote(val depot: Depot) {
    val c get() = depot.catalogue
    val r: Regles get() = depot.regles
    val etat: Etat get() = depot.etat ?: vide
    private val vide = Etat(0)

    // ---------- pages ----------
    var page by mutableStateOf<Page>(Page.Accueil)
        private set
    var onglet by mutableStateOf<Page>(Page.Accueil)
        private set
    var sens = Sens.FOND
        private set
    private val retour = mutableStateListOf<Page>()
    val peutRevenir get() = page != Page.Accueil || retour.isNotEmpty()

    var message by mutableStateOf<Message?>(null)
    var feuille by mutableStateOf<Feuille?>(null)

    var filtre by mutableStateOf(Filtre())
    /** Filtres du choix d'un exercice. */
    var filtreChoix by mutableStateOf(Filtre())
    var chercheSeance by mutableStateOf("")
    var muscleSeance by mutableStateOf("")
    var ouverte by mutableStateOf<String?>(null)
    var brouillon by mutableStateOf<Brouillon?>(null)
    /** Séance passée et rang de l'exercice à changer. */
    var echange by mutableStateOf<Pair<String, Int>?>(null)
    /** Modification de l'ordre de la séance en cours. */
    var modifie by mutableStateOf(false)

    /** L'accueil a défilé : son bouton « Reprendre » n'est plus visible. */
    var ouverturePassee by mutableStateOf(false)
    /** Les chiffres de l'accueil montent de zéro une fois par lancement. */
    var accueilli = false

    private val visites = HashMap<Page, Int>()
    /** Ce qu'une page retient (défilement, liste dépliée) vaut pour une visite : on le retrouve en revenant, pas en la rouvrant. */
    fun cle(p: Page) = "$p ${visites[p] ?: 0}"

    fun va(p: Page, reset: Boolean = false, s: Sens = Sens.AVANT) {
        if (page == p && !reset) return
        if (s == Sens.AVANT || p == Page.Accueil && page !in ONGLETS) visites.merge(p, 1, Int::plus)
        sens = s
        if (reset) retour.clear() else retour += page
        if (p in ONGLETS) onglet = p
        page = p
    }

    fun onglet(p: Page) {
        if (p == page) return
        val a = ONGLETS.indexOf(if (page in ONGLETS) page else onglet)
        val b = ONGLETS.indexOf(p)
        modifie = false
        va(p, true, if (b > a) Sens.DROITE else if (b < a) Sens.GAUCHE else Sens.ARRIERE)
    }

    fun revient() {
        if (feuille != null) { feuille = null; return }
        if (page == Page.EnCours) { if (modifie) modifie = false else reduit(); return }
        sens = Sens.ARRIERE
        page = retour.removeLastOrNull() ?: if (etat.live != null && page != Page.Accueil) Page.EnCours else if (page in ONGLETS) Page.Accueil else onglet
        if (page in ONGLETS) onglet = page
    }

    private fun accueil() = va(Page.Accueil, true, Sens.ARRIERE)
    fun reduit() { modifie = false; accueil() }

    fun dit(texte: String, bouton: String? = null, action: (() -> Unit)? = null) { message = Message(texte, bouton, action) }
    /** Message avec « Annuler ». */
    private fun annulable(texte: String, avant: Etat, suite: () -> Unit = {}) = dit(texte, "Annuler") { depot.change { defait(it, avant) }; suite() }
    /** Une récupération ou une séance lancée entre-temps n'est pas perdue par l'annulation d'autre chose. */
    private fun defait(maintenant: Etat, avant: Etat) = avant.copy(live = if (avant.live?.start == maintenant.live?.start || maintenant.live == null) avant.live else maintenant.live)

    // ---------- exercices ----------
    fun favori(id: String) = depot.change { it.copy(favs = if (id in it.favs) it.favs - id else it.favs + id) }
    fun fiche(id: String, choix: Choix? = null) = va(Page.Fiche(id, choix))
    fun technique() = depot.change { it.copy(tech = !it.tech) }

    fun correspond(x: Exercice, f: Filtre) = (f.groupe.isEmpty() || x.groupe == f.groupe) && (f.zone.isEmpty() || x.zone == f.zone) &&
        (f.genre.isEmpty() || f.genre in c.genres(x)) && (!f.favoris || x.id in etat.favs) && c.trouve(x, f.q)

    fun position(choix: Choix?, groupe: String) = when (choix) {
        Choix.MODELE -> r.rangDans(brouillon?.items ?: emptyList(), groupe)
        else -> r.rangSuivant(etat.live, groupe)
    }

    fun choisit(id: String, choix: Choix) = when (choix) {
        Choix.PASSE -> feuille = Feuille.Echange(id)
        Choix.MODELE -> {
            brouillon?.let { b -> brouillon = b.copy(items = b.items + r.modele(etat, id, r.rangDans(b.items, r.groupe(id))), cles = b.cles + Regles.uid()) }
            sens = Sens.ARRIERE
            retour.clear()
            retour += Page.Seances
            page = Page.Editeur
            dit("${r.ex(id).nom} ajouté")
        }
        Choix.ENCOURS -> { ajoute(id); va(Page.EnCours, true) }
    }

    // ---------- séance en cours ----------
    val live: EnCours? get() = etat.live
    private fun live(f: (EnCours) -> EnCours) = depot.change { e -> e.live?.let { e.copy(live = f(it)) } ?: e }

    /** Charge et répétitions affichées, et de quoi savoir si elles sont encore à jour. */
    var kg by mutableStateOf("")
    var reps by mutableStateOf("")
    private var cleSaisie = ""
    private var proposee = ""

    /** Pré-remplit la saisie quand l'exercice, la série ou la position change ; une saisie faite à la main est gardée. */
    fun prepare() {
        val l = live ?: return
        val x = l.actuel ?: return
        val (k, n) = r.saisie(etat, l, l.i)
        val cle = "${l.start}:${x.u}:${x.sets.size}:${r.rang(l, l.i)}"
        val offre = "$k:$n"
        val intacte = "${lisNombre(kg)}:${lisNombre(reps).roundToInt()}" == proposee
        if (cle == cleSaisie && (offre == proposee || !intacte)) return
        cleSaisie = cle
        proposee = offre
        kg = num(k)
        reps = "$n"
    }

    fun changeKg(d: Double) { kg = num(maxOf(0.0, ((lisNombre(kg) + d) * 100).roundToInt() / 100.0)) }
    fun changeReps(sens: Int) { reps = "${maxOf(1, lisNombre(reps).roundToInt() + sens * if (live?.actuel?.let { r.duree(it.ex) } == true) 5 else 1)}" }

    private fun lance(t: Modele?, ids: List<String>): Boolean {
        if (live != null) { feuille = Feuille.DejaEnCours; return false }
        depot.change { it.copy(live = r.demarre(t, ids, System.currentTimeMillis())) }
        modifie = false
        va(Page.EnCours, true)
        return true
    }

    fun demarre(id: String) { etat.tpls.find { it.id == id }?.let { lance(it, emptyList()) } }
    fun libre() { if (lance(null, emptyList())) suite() }
    fun libreAvec(id: String) { lance(null, listOf(id)) }
    fun ajoute(id: String) = live { r.ajoute(it, id) }
    fun reprends() { feuille = null; modifie = false; va(Page.EnCours, true) }
    fun va(k: Int) = live { it.copy(i = k) }
    fun suivant() = live?.let { if (it.i < it.items.size - 1) va(it.i + 1) else suite() }

    /** Choix du prochain exercice. */
    fun suite() {
        modifie = false
        filtreChoix = Filtre(groupe = live?.let(r::muscleEnCours) ?: "")
        va(Page.Suite)
    }

    fun serieFaite(): Boolean {
        val x = live?.actuel ?: return false
        val n = lisNombre(reps).roundToInt()
        if (n < 1) { dit(if (r.duree(x.ex)) "Indiquez la durée tenue" else "Indiquez au moins 1 répétition"); return false }
        live { r.note(it, lisNombre(kg), n, System.currentTimeMillis()) }
        return true
    }

    fun finRepos() = live { r.finRepos(it, System.currentTimeMillis()) }
    fun sonne() = live { l -> l.copy(rest = l.rest?.copy(sonne = true)) }
    fun recup(d: Int) = depot.change { it.copy(rest = (it.rest + d).coerceIn(15, 600)) }

    fun oteSerie(k: Int) {
        val avant = etat
        live { r.oteSerie(it, k) }
        annulable("Série ${k + 1} supprimée", avant)
    }

    fun deplaceEnCours(k: Int, d: Int) = live { l -> l.items.deplace(k, d)?.let { n -> l.copy(items = n, i = n.indexOf(l.actuel)) } ?: l }
    fun oteEnCours(k: Int) {
        val avant = etat
        val x = live?.items?.get(k) ?: return
        live { l -> (l.items - x).let { n -> l.copy(items = n, i = if (l.actuel == x) k.coerceIn(0, maxOf(0, n.size - 1)) else n.indexOf(l.actuel)) } }
        annulable("${r.ex(x.ex).nom} retiré", avant)
    }

    // ---------- fin de séance ----------
    var choixFin by mutableStateOf(Regles.Choix.NOUVELLE)
    var nomFin by mutableStateOf("")

    fun finit() {
        val l = live ?: return
        val t = etat.tpls.find { it.id == l.tpl }
        choixFin = if (t != null) Regles.Choix.MAJ else Regles.Choix.NOUVELLE
        nomFin = if (t != null) "${t.nom} (variante)" else "Séance du ${jourMois(LocalDate.now())}"
        feuille = null
        modifie = false
        va(Page.Fin)
    }

    fun termine() {
        if (live?.items?.any { it.sets.isNotEmpty() } != true) return
        val f = r.termine(etat, choixFin, nomFin, System.currentTimeMillis())
        depot.change { f.etat }
        accueil()
        dit(f.message)
    }

    fun abandonne() {
        val avant = etat
        feuille = null
        depot.change { it.copy(live = null) }
        accueil()
        annulable("Séance abandonnée", avant)
    }

    // ---------- séances enregistrées ----------
    fun nouvelle() { brouillon = Brouillon(null, "", emptyList(), emptyList()); va(Page.Editeur) }
    fun edite(id: String) { etat.tpls.find { it.id == id }?.let { t -> brouillon = Brouillon(t.id, t.nom, t.items, t.items.map { Regles.uid() }); va(Page.Editeur) } }
    fun ajouteAuBrouillon() { filtreChoix = Filtre(); va(Page.Exercices(Choix.MODELE)) }
    fun deplace(k: Int, d: Int) { brouillon?.let { b -> b.items.deplace(k, d)?.let { brouillon = b.copy(items = it, cles = b.cles.deplace(k, d)!!) } } }
    fun regle(k: Int, x: ModeleExo) { brouillon?.let { b -> brouillon = b.copy(items = b.items.toMutableList().also { it[k] = x }) } }
    fun ote(k: Int) {
        val b = brouillon ?: return
        val (x, cle) = b.items[k] to b.cles[k]
        brouillon = b.copy(items = b.items.filterIndexed { i, _ -> i != k }, cles = b.cles - cle)
        dit("${r.ex(x.ex).nom} retiré", "Annuler") {
            brouillon?.takeIf { it.id == b.id }?.let { n -> val j = minOf(k, n.items.size); brouillon = n.copy(items = n.items.toMutableList().apply { add(j, x) }, cles = n.cles.toMutableList().apply { add(j, cle) }) }
        }
    }

    fun enregistre() {
        val b = brouillon ?: return
        if (b.items.isEmpty()) { dit("Ajoutez au moins un exercice"); return }
        val t = Modele(b.id ?: Regles.uid(), b.nom.trim().ifEmpty { "Ma séance" }, b.items)
        depot.change { e -> e.copy(tpls = if (e.tpls.any { it.id == t.id }) e.tpls.map { if (it.id == t.id) t else it } else e.tpls + t) }
        va(Page.Seances, true, Sens.ARRIERE)
        dit("Séance « ${t.nom} » enregistrée")
    }

    fun supprimeModele() {
        val avant = etat
        val t = avant.tpls.find { it.id == brouillon?.id } ?: return
        feuille = null
        depot.change { it.copy(tpls = it.tpls - t) }
        va(Page.Seances, true, Sens.ARRIERE)
        annulable("Séance « ${t.nom} » supprimée", avant)
    }

    fun ajouteA(modele: String, id: String) {
        val avant = etat
        feuille = null
        depot.change { e -> e.copy(tpls = e.tpls.map { t -> if (t.id == modele) t.copy(items = t.items + r.modele(e, id, r.rangDans(t.items, r.groupe(id)))) else t }) }
        etat.tpls.find { it.id == modele }?.let { annulable("Ajouté à « ${it.nom} »", avant) }
    }

    // ---------- historique ----------
    fun ouvre(id: String) {
        ouverte = if (page == Page.Historique && ouverte == id) null else id
        if (page != Page.Historique) va(Page.Historique, true)
    }

    fun supprime(id: String) {
        val avant = etat
        feuille = null
        ouverte = null
        depot.change { e -> e.copy(hist = e.hist.filter { it.id != id }) }
        annulable("Séance supprimée", avant) { ouverte = id }
    }

    fun change(id: String, k: Int) {
        echange = id to k
        val a = r.aChanger(etat, id, k) ?: return
        filtreChoix = Filtre(groupe = c.groupe(r.groupe(a.fait))?.id ?: "")
        va(Page.Exercices(Choix.PASSE))
    }

    fun aChanger() = echange?.let { r.aChanger(etat, it.first, it.second) }

    fun echange(id: String, corrige: Boolean) {
        val a = aChanger()
        feuille = null
        if (a == null) return
        val avant = etat
        depot.change { r.change(it, a, id, corrige) }
        ouverte = a.seance.id
        va(Page.Historique, true, Sens.ARRIERE)
        annulable(if (corrige) "Exercice changé, séance enregistrée aussi" else "Exercice changé", avant)
    }

    // ---------- salle, réglages, données ----------
    fun coche(q: String) = depot.change { it.copy(absent = if (q in it.absent) it.absent - q else it.absent + q) }

    fun note(id: String, valeurs: Map<String, String>) {
        val v = valeurs.mapValues { it.value.trim() }.filterValues { it.isNotEmpty() }
        feuille = null
        depot.change { it.copy(reglages = if (v.isEmpty()) it.reglages - id else it.reglages + (id to v)) }
        dit("Réglages enregistrés : ${r.ex(id).nom}")
    }

    fun nomme(nom: String) {
        feuille = null
        depot.change { it.copy(nom = nom.trim()) }
    }

    fun efface() {
        feuille = null
        depot.change { Etat(System.currentTimeMillis(), nom = "", rest = it.rest, tech = it.tech, absent = it.absent) }
        accueil()
        dit("Tout est effacé")
    }

    /** Contenu d'un fichier choisi ou partagé depuis l'appli web : demande confirmation avant de remplacer les données. */
    fun recoit(texte: String?) {
        val lue = texte?.let { Sauvegarde.lis(it, c) }
        if (lue == null) dit(if (texte == null) "Lecture du fichier impossible" else "Ce fichier n'est pas une sauvegarde d'Appli Sport") else feuille = Feuille.Restaure(lue)
    }

    fun restaure(e: Etat) {
        feuille = null
        depot.change { e.copy(nom = e.nom ?: it.nom) } // l'appli web n'a pas de prénom
        va(Page.Accueil, true)
        dit("Sauvegarde restaurée")
    }

    companion object {
        val ONGLETS = listOf(Page.Accueil, Page.Seances, Page.Historique, Page.Exercices(null))
    }
}

/** Feuilles qui montent du bas de l'écran. */
sealed interface Feuille {
    data object DejaEnCours : Feuille
    data class Prenom(val premier: Boolean) : Feuille
    data class AjouterA(val id: String) : Feuille
    /** Séries de la semaine pour un muscle. */
    data class Series(val groupe: String) : Feuille
    data class Reglages(val id: String) : Feuille
    data class Echange(val id: String) : Feuille
    class Restaure(val lue: Sauvegarde.Lue) : Feuille
    class Confirme(val titre: String, val texte: String, val bouton: String, val action: () -> Unit) : Feuille
}
