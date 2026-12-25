package fr.applisport.essai3d

import android.content.res.AssetManager
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import org.json.JSONArray
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Fichiers de assets/3d (écrits par outils/emballe.py), lus hors du fil d'affichage. */
class Donnees(private val assets: AssetManager) {
    val scene = JSONObject(String(octets("3d/scene.json")))
    val fichiers = listOf("corps.vtx", "corps.idx", "machine.vtx", "machine.idx", "studio.bin").associateWith { tampon("3d/$it") }
    val poses = FloatArray(scene.getInt("poses") * scene.getJSONObject("corps").getInt("os") * 7)
        .also { tampon("3d/poses.bin").asFloatBuffer().get(it) }
    val images = listOf(
        "skin.jpg", "hair.png", "zones.png", "normal.png", "grain-peau.png", "grain-toile.png", "grain-cuir.png",
        "machine-ombre.webp", "machine-sol.webp",
    ).associateWith(::image)
    val materiaux = listOf("peau", "yeux", "cheveux", "machine", "machine-estompee", "cable", "sol")
        .associateWith { tampon("materiaux/$it.filamat") }

    private fun octets(nom: String) = assets.open(nom).use { it.readBytes() }

    private fun tampon(nom: String): ByteBuffer = octets(nom).let {
        ByteBuffer.allocateDirect(it.size).order(ByteOrder.nativeOrder()).apply { put(it); flip() }
    }

    // valeurs brutes : ni transparence prémultipliée, ni mise à l'échelle
    private fun image(nom: String): Bitmap {
        val o = BitmapFactory.Options().apply {
            inPremultiplied = false
            inScaled = false
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return checkNotNull(assets.open("3d/$nom").use { BitmapFactory.decodeStream(it, null, o) }) { "image illisible : $nom" }
    }
}

fun JSONArray.flottants() = FloatArray(length()) { getDouble(it).toFloat() }
fun JSONArray.entiers() = IntArray(length()) { getInt(it) }
