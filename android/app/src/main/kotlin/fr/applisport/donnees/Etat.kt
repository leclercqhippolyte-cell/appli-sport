package fr.applisport.donnees

/** Une série faite : charge (ou aide), répétitions (ou secondes), heure, récupération qui a suivi (s). */
data class Serie(val kg: Double, val reps: Int, val at: Long, val rest: Int? = null)

/** Valeurs prévues par la séance enregistrée. */
data class Prevu(val sets: Int, val reps: Int, val kg: Double)

/** Exercice d'une séance terminée ; pos : rang parmi les exercices du même groupe musculaire. */
data class Fait(
    val ex: String,
    val nom: String,
    val groupe: String,
    val pos: Int,
    val plan: Prevu?,
    val duree: Boolean,
    val assiste: Boolean,
    val sets: List<Serie>,
)

data class Seance(val id: String, val at: Long, val end: Long, val dur: Int, val tpl: String?, val nom: String, val items: List<Fait>)

data class ModeleExo(val ex: String, val sets: Int, val reps: Int, val kg: Double)

/** Séance enregistrée, à refaire. */
data class Modele(val id: String, val nom: String, val items: List<ModeleExo>)

data class ExoEnCours(val u: String, val ex: String, val t: Prevu?, val sets: List<Serie>)

/** Récupération en cours, après la série s de l'exercice uid. */
data class Repos(val at: Long, val uid: String, val s: Int, val sonne: Boolean = false)

data class EnCours(val start: Long, val tpl: String?, val nom: String, val i: Int, val rest: Repos?, val items: List<ExoEnCours>) {
    val actuel get() = items.getOrNull(i)
}

/** Toutes les données de l'appli. hist : la séance la plus récente d'abord. */
data class Etat(
    val since: Long,
    val favs: List<String> = emptyList(),
    val tpls: List<Modele> = emptyList(),
    val hist: List<Seance> = emptyList(),
    val live: EnCours? = null,
    /** Récupération visée (s). */
    val rest: Int = 90,
    /** Matériel absent de la salle. */
    val absent: Set<String> = emptySet(),
    /** Réglages notés : exercice, champ, valeur. */
    val reglages: Map<String, Map<String, String>> = emptyMap(),
    /** Données techniques affichées sur la 3D. */
    val tech: Boolean = false,
    /** Date de la dernière sauvegarde exportée. */
    val saved: Long? = null,
    /** Prénom de l'accueil ; vide : pas donné, null : pas encore demandé. */
    val nom: String? = null,
)
