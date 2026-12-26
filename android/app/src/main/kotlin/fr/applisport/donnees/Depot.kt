package fr.applisport.donnees

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import java.util.concurrent.Executors

/** Données de l'appli : tenues en mémoire pour l'affichage, écrites aussitôt dans la base sur un autre fil. */
class Depot(contexte: Context) {
    val catalogue = Catalogue(contexte.assets.open("donnees.json").bufferedReader().use { it.readText() })
    val regles = Regles(catalogue)
    private val base = Base.ouvre(contexte)
    private val ecriture = Executors.newSingleThreadExecutor()
    private val ecran = Handler(Looper.getMainLooper())
    private var ecrit: Etat? = null // dernier état écrit ; ne sert que sur le fil d'écriture

    /** null tant que la base n'a pas été lue. */
    var etat by mutableStateOf<Etat?>(null)
        private set
    private val attente = ArrayList<(Etat) -> Unit>()

    init {
        ecriture.execute {
            val lu = base.tables().lis(catalogue)
            ecrit = lu
            ecran.post {
                etat = lu ?: Etat(System.currentTimeMillis())
                attente.forEach { it(etat!!) }
                attente.clear()
            }
        }
    }

    /** Appelle [f] sur le fil d'affichage dès que les données sont lues. */
    fun quandPret(f: (Etat) -> Unit) { etat?.let(f) ?: attente.add(f) }

    /** À n'appeler que depuis le fil d'affichage. */
    fun change(f: (Etat) -> Etat) {
        val e = f(etat ?: return)
        if (e === etat) return
        etat = e
        ecriture.execute {
            try {
                base.tables().ecris(ecrit, e)
                ecrit = e
            } catch (x: RuntimeException) {
                Log.e("AppliSport", "écriture impossible", x) // l'état suivant réécrira aussi ce qui manque
            }
        }
    }
}
