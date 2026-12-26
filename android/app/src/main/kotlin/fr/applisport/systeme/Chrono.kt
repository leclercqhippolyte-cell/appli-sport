package fr.applisport.systeme

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import fr.applisport.Application
import fr.applisport.MainActivity
import fr.applisport.R
import fr.applisport.donnees.mmss
import fr.applisport.ui.Pilote

/**
 * Récupération hors de l'appli : une notification avec le chrono qui tourne, et un réveil exact qui fait vibrer
 * le téléphone au temps visé, même écran éteint.
 */
object Chrono {
    const val OUVRE = "fr.applisport.OUVRE"
    private const val SEANCE = "seance"
    private const val FIN = "recup-finie"
    private val VIBRE = longArrayOf(0, 200, 100, 200)

    /** L'appli est à l'écran. */
    var visible = false

    private fun notifications(c: Context) = c.getSystemService(NotificationManager::class.java).apply {
        createNotificationChannel(NotificationChannel(SEANCE, "Séance en cours", NotificationManager.IMPORTANCE_LOW).apply { description = "Exercice et chrono de récupération"; setShowBadge(false) })
        createNotificationChannel(NotificationChannel(FIN, "Récupération terminée", NotificationManager.IMPORTANCE_HIGH).apply { description = "Vibre au temps de récupération visé"; enableVibration(true); vibrationPattern = VIBRE; setSound(null, null) })
    }

    private fun ouvre(c: Context) = PendingIntent.getActivity(c, 1, Intent(c, MainActivity::class.java).setAction(OUVRE).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
    private fun reveil(c: Context) = PendingIntent.getBroadcast(c, 2, Intent(c, Recepteur::class.java).setAction(Recepteur.TEMPS), PendingIntent.FLAG_IMMUTABLE)
    private fun reprends(c: Context) = PendingIntent.getBroadcast(c, 3, Intent(c, Recepteur::class.java).setAction(Recepteur.REPRENDS), PendingIntent.FLAG_IMMUTABLE)

    /** À appeler à chaque changement de la séance en cours ou du temps visé. */
    fun suit(c: Context, p: Pilote) {
        montre(c, p)
        val alarme = c.getSystemService(AlarmManager::class.java)
        val r = p.etat.live?.rest
        val fin = r?.let { it.at + p.etat.rest * 1000L }
        if (r == null || r.sonne || fin!! <= System.currentTimeMillis()) return alarme.cancel(reveil(c))
        if (Build.VERSION.SDK_INT < 31 || alarme.canScheduleExactAlarms()) alarme.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, reveil(c))
        else alarme.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, fin, reveil(c))
    }

    fun montre(c: Context, p: Pilote) {
        val n = notifications(c)
        val l = p.etat.live
        if (l?.rest == null) n.cancel(2)
        if (l == null) return n.cancel(1)
        val x = l.actuel?.let { p.r.ex(it.ex).nom }
        val b = Notification.Builder(c, SEANCE).setSmallIcon(R.drawable.barre).setColor(0xFF11213B.toInt()).setContentIntent(ouvre(c))
            .setOngoing(true).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_WORKOUT).setVisibility(Notification.VISIBILITY_PUBLIC)
        // Android 16 : chrono affiché dans la barre d'état, à côté de la caméra (« Live Update »), sur les téléphones qui le proposent
        if (Build.VERSION.SDK_INT >= 36) b.addExtras(Bundle().apply { putBoolean(Notification.EXTRA_REQUEST_PROMOTED_ONGOING, true) })
        val r = l.rest
        if (r != null) b.setContentTitle("Récupération, objectif ${mmss(p.etat.rest)}").setContentText(x ?: l.nom).setWhen(r.at).setUsesChronometer(true).setShowWhen(true)
            .addAction(Notification.Action.Builder(null, "Reprendre", reprends(c)).build())
        else b.setContentTitle(l.nom).setContentText(x ?: "Séance en cours").setWhen(l.start).setUsesChronometer(true).setShowWhen(true)
        n.notify(1, b.build()) // sans l'autorisation d'Android, rien ne s'affiche
    }

    /** Temps de récupération atteint. */
    fun sonne(c: Context, p: Pilote) {
        val l = p.etat.live ?: return
        if (l.rest == null || l.rest.sonne) return
        p.sonne()
        val n = notifications(c)
        if (visible || !n.areNotificationsEnabled()) {
            @Suppress("DEPRECATION")
            c.getSystemService(Vibrator::class.java).vibrate(VibrationEffect.createWaveform(VIBRE, -1), android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_ALARM).build())
            return
        }
        n.notify(
            2,
            Notification.Builder(c, FIN).setSmallIcon(R.drawable.barre).setColor(0xFF11213B.toInt()).setContentTitle("C'est reparti").setContentText(l.actuel?.let { p.r.ex(it.ex).nom } ?: l.nom)
                .setContentIntent(ouvre(c)).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setTimeoutAfter(60_000)
                .addAction(Notification.Action.Builder(null, "Reprendre", reprends(c)).build()).build(),
        )
    }
}

class Recepteur : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) {
        val p = (c.applicationContext as Application).pilote
        val suite = goAsync()
        p.depot.quandPret {
            when (i.action) {
                TEMPS -> Chrono.sonne(c, p)
                REPRENDS -> { p.finRepos(); Chrono.suit(c, p) }
                Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED -> Chrono.suit(c, p)
            }
            suite.finish()
        }
    }

    companion object {
        const val TEMPS = "fr.applisport.TEMPS"
        const val REPRENDS = "fr.applisport.REPRENDS"
    }
}
