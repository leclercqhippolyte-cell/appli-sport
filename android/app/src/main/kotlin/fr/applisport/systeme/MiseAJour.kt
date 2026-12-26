package fr.applisport.systeme

import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageInstaller
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import fr.applisport.BuildConfig
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * Mises à jour de l'appli : lit version.json sur le site du projet, télécharge l'APK, vérifie son
 * empreinte et le confie à l'installateur d'Android, qui refuse tout APK signé avec une autre clé.
 */
class MiseAJour private constructor(private val c: Context) {
    class Version(val code: Int, val nom: String, val url: String, val taille: Long, val sha256: String, val nouveautes: String)

    sealed interface Etat {
        data class Rien(val verifiee: Long?) : Etat
        data object Cherche : Etat
        class Prete(val v: Version) : Etat
        class Telecharge(val part: Float) : Etat
        /** Android demande une fois d'autoriser l'appli à installer ses mises à jour. */
        class Autorise(val v: Version) : Etat
        class Installe(val v: Version) : Etat
        class Echec(val raison: String) : Etat
    }

    var etat by mutableStateOf<Etat>(Etat.Rien(null))
        private set
    private val fil = Executors.newSingleThreadExecutor()
    private val ecran = Handler(Looper.getMainLooper())
    private val memoire = c.getSharedPreferences("maj", Context.MODE_PRIVATE)
    @Volatile private var arret = false
    private var demandee = false // la question d'Android a été affichée
    private val occupe get() = etat is Etat.Cherche || etat is Etat.Telecharge || etat is Etat.Installe

    init { etat = Etat.Rien(memoire.getLong("verifiee", 0).takeIf { it > 0 }) }

    /** force : à la demande ; sinon, une fois toutes les six heures au plus, sans rien dire en cas d'échec. */
    fun cherche(force: Boolean, trouvee: (Version) -> Unit = {}) {
        if (occupe || (etat is Etat.Prete && !force)) return
        val avant = etat
        if (!force && System.currentTimeMillis() - memoire.getLong("essai", 0) < 6 * 3_600_000L) return
        memoire.edit().putLong("essai", System.currentTimeMillis()).apply()
        etat = Etat.Cherche
        fil.execute {
            val r = try {
                val t = ouvre("${ADRESSE}version.json").run { inputStream.use { it.readBytes().decodeToString() } }
                val v = lis(t)
                if (v.code > BuildConfig.VERSION_CODE) Etat.Prete(v) else Etat.Rien(System.currentTimeMillis())
            } catch (e: Exception) {
                Log.i("AppliSport", "mise à jour non vérifiée : $e")
                if (force) Etat.Echec(if (e is java.io.FileNotFoundException) "Aucune version publiée pour l'instant." else "Impossible de vérifier : pas de connexion ?") else avant
            }
            ecran.post {
                etat = r
                if (r is Etat.Rien && r.verifiee != null && r !== avant) memoire.edit().putLong("verifiee", r.verifiee).apply()
                if (r is Etat.Prete) trouvee(r.v)
            }
        }
    }

    fun annule() { arret = true }

    /** Ouvre le réglage d'Android qui autorise l'appli à s'installer elle-même. */
    fun autorise() {
        val i = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${c.packageName}")).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try { c.startActivity(i) } catch (e: ActivityNotFoundException) { (etat as? Etat.Autorise)?.let { telechargeEtInstalle(it.v) } } // l'installateur posera la question
    }

    /** Au retour dans l'appli, après le réglage d'Android ou une demande de confirmation restée sans réponse. */
    fun retour() {
        when (val s = etat) {
            is Etat.Autorise -> if (c.packageManager.canRequestPackageInstalls()) telechargeEtInstalle(s.v)
            is Etat.Installe -> if (demandee) etat = Etat.Prete(s.v)
            else -> {}
        }
    }

    fun installe(v: Version) {
        if (occupe) return
        if (c.packageManager.canRequestPackageInstalls()) telechargeEtInstalle(v) else etat = Etat.Autorise(v)
    }

    private fun telechargeEtInstalle(v: Version) {
        demandee = false
        arret = false
        etat = Etat.Telecharge(0f)
        fil.execute {
            val f = File(c.cacheDir, "maj.apk")
            try {
                telecharge(v, f)
                if (!arret) { ecran.post { etat = Etat.Installe(v) }; confie(f) } else ecran.post { etat = Etat.Prete(v) }
            } catch (e: Exception) {
                Log.w("AppliSport", "mise à jour impossible", e)
                ecran.post { etat = Etat.Echec(if (e is Abimee) "Le fichier téléchargé est abîmé. Réessayez." else "La mise à jour n'a pas pu être téléchargée. Réessayez avec une bonne connexion.") }
            } finally {
                f.delete()
            }
        }
    }

    private class Abimee : IOException()

    private fun ouvre(u: String) = (URL(u).openConnection() as HttpURLConnection).apply { connectTimeout = 15_000; readTimeout = 30_000; useCaches = false }

    private fun telecharge(v: Version, f: File) {
        val h = MessageDigest.getInstance("SHA-256")
        var fait = 0L
        var dit = 0L
        ouvre(v.url).inputStream.use { e ->
            f.outputStream().use { s ->
                val t = ByteArray(1 shl 16)
                while (!arret) {
                    val n = e.read(t)
                    if (n < 0) break
                    s.write(t, 0, n)
                    h.update(t, 0, n)
                    fait += n
                    if (fait > v.taille) throw Abimee()
                    if (fait - dit > 300_000) { dit = fait; val part = fait.toFloat() / v.taille; ecran.post { if (etat is Etat.Telecharge) etat = Etat.Telecharge(part) } }
                }
            }
        }
        if (!arret && h.digest().joinToString("") { "%02x".format(it) } != v.sha256) throw Abimee()
    }

    private fun confie(f: File) {
        val i = c.packageManager.packageInstaller
        val p = PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
            setAppPackageName(c.packageName)
            setSize(f.length())
            if (Build.VERSION.SDK_INT >= 31) setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED) // sans question quand Android le permet
        }
        i.openSession(i.createSession(p)).use { s ->
            s.openWrite("appli", 0, f.length()).use { o -> f.inputStream().use { it.copyTo(o) }; s.fsync(o) }
            // l'installateur complète l'intention avec le résultat : elle doit rester modifiable, et vise notre seul récepteur
            s.commit(PendingIntent.getBroadcast(c, 4, Intent(c, Resultat::class.java), PendingIntent.FLAG_UPDATE_CURRENT or if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0).intentSender)
        }
    }

    private fun repond(i: Intent) {
        when (val s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE)) {
            PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                val q = if (Build.VERSION.SDK_INT >= 33) i.getParcelableExtra(Intent.EXTRA_INTENT, Intent::class.java) else @Suppress("DEPRECATION") i.getParcelableExtra(Intent.EXTRA_INTENT)
                demandee = true
                if (q != null) c.startActivity(q.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            PackageInstaller.STATUS_SUCCESS -> etat = Etat.Rien(System.currentTimeMillis())
            PackageInstaller.STATUS_FAILURE_ABORTED -> etat = Etat.Echec("Installation annulée. Vous pouvez relancer la mise à jour quand vous voulez.")
            else -> {
                Log.w("AppliSport", "installation refusée : $s ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}")
                etat = Etat.Echec(if (s == PackageInstaller.STATUS_FAILURE_STORAGE) "Il n'y a pas assez de place sur le téléphone." else "Android a refusé la mise à jour. Réessayez plus tard.")
            }
        }
    }

    /** Résultat de l'installateur d'Android. */
    class Resultat : BroadcastReceiver() {
        override fun onReceive(c: Context, i: Intent) = de(c).repond(i)
    }

    companion object {
        /** Dossier apk/ du site du projet : la dernière version publiée, écrite par outils/publie.py. */
        private const val ADRESSE = BuildConfig.PUBLICATION

        private var unique: MiseAJour? = null
        /** À n'appeler que depuis le fil d'affichage. */
        fun de(c: Context) = unique ?: MiseAJour(c.applicationContext).also { unique = it }

        /** Lit version.json ; l'APK ne peut venir que du même dossier. */
        fun lis(texte: String): Version {
            val o = JSONObject(texte)
            val v = Version(o.getInt("code"), o.getString("nom"), o.getString("url"), o.getLong("taille"), o.getString("sha256").lowercase(), o.optString("nouveautes"))
            require(v.url.startsWith(ADRESSE) && ".." !in v.url && v.sha256.length == 64 && v.taille in 1..500_000_000L)
            return v
        }
    }
}
