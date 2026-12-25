package com.vozpuente.app.voice

import android.net.ConnectivityManager
import android.os.StatFs
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.vozpuente.app.specs.NativeTranslatorSpec

/** On-device translation with Google ML Kit. */
class TranslatorModule(private val context: ReactApplicationContext) :
  NativeTranslatorSpec(context) {
  private val manager = RemoteModelManager.getInstance()
  private val models =
    listOf(TranslateLanguage.ENGLISH, TranslateLanguage.SPANISH).map {
      TranslateRemoteModel.Builder(it).build()
    }
  private val translators = mutableMapOf<String, Translator>()

  @Volatile private var downloading = false

  override fun getName() = NAME

  override fun invalidate() {
    synchronized(translators) {
      translators.values.forEach { it.close() }
      translators.clear()
    }
    super.invalidate()
  }

  private fun checkInstalled(done: (Boolean) -> Unit) {
    Tasks.whenAllSuccess<Boolean>(models.map { manager.isModelDownloaded(it) })
      .addOnSuccessListener { results -> done(results.all { it }) }
      .addOnFailureListener { done(false) }
  }

  override fun status(promise: Promise) = checkInstalled { installed ->
    promise.resolve(
      when {
        installed -> "installed"
        downloading -> "downloading"
        else -> "downloadable"
      },
    )
  }

  override fun download(allowCellular: Boolean, promise: Promise) {
    val network = context.getSystemService(ConnectivityManager::class.java)
    if (network.activeNetwork == null) {
      promise.reject("offline", "No network connection")
      return
    }
    // ML Kit would otherwise wait silently until Wi-Fi appears.
    if (!allowCellular && network.isActiveNetworkMetered) {
      promise.reject("needs_wifi", "Waiting for Wi-Fi or permission to use mobile data")
      return
    }
    if (StatFs(context.filesDir.path).availableBytes < NEEDED_BYTES) {
      promise.reject("low_storage", "Not enough free space")
      return
    }
    val conditions =
      DownloadConditions.Builder().apply { if (!allowCellular) requireWifi() }.build()
    downloading = true
    Tasks.whenAll(models.map { manager.download(it, conditions) }).addOnCompleteListener { task ->
      downloading = false
      if (task.isSuccessful) promise.resolve(null)
      else promise.reject("download_failed", task.exception?.message, task.exception)
    }
  }

  override fun translate(text: String, from: String, to: String, promise: Promise) {
    checkInstalled { installed ->
      if (!installed) {
        promise.reject("translation_language_missing", "Languages are not downloaded")
        return@checkInstalled
      }
      val translator =
        synchronized(translators) {
          translators.getOrPut("$from-$to") {
            Translation.getClient(
              TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build(),
            )
          }
        }
      translator
        .translate(text)
        .addOnSuccessListener { promise.resolve(it) }
        .addOnFailureListener { promise.reject("translation_failed", it.message, it) }
    }
  }

  companion object {
    const val NAME = "VozTranslator"
    private const val NEEDED_BYTES = 150L * 1024 * 1024
  }
}
