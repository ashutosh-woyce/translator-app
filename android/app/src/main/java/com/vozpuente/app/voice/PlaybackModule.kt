package com.vozpuente.app.voice

import android.content.Intent
import android.media.AudioAttributes
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.speech.tts.Voice
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.vozpuente.app.specs.NativePlaybackSpec
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/** Speaks text using only voices that are installed and work without a network. */
class PlaybackModule(private val context: ReactApplicationContext) : NativePlaybackSpec(context) {
  private var engine: TextToSpeech? = null
  private var ready = false
  private val waiting = mutableListOf<(TextToSpeech?) -> Unit>()
  private val pending = ConcurrentHashMap<String, Promise>()

  override fun getName() = NAME

  override fun invalidate() {
    synchronized(this) {
      engine?.shutdown()
      engine = null
      ready = false
    }
    super.invalidate()
  }

  /** Runs [action] once the engine is ready, or with null when the phone has none. */
  private fun withEngine(action: (TextToSpeech?) -> Unit) {
    synchronized(this) {
      if (!ready) {
        waiting.add(action)
        if (engine == null) engine = TextToSpeech(context, ::initialised)
        return
      }
    }
    action(engine)
  }

  private fun initialised(status: Int) {
    val actions: List<(TextToSpeech?) -> Unit>
    val result: TextToSpeech?
    synchronized(this) {
      if (status == TextToSpeech.SUCCESS) {
        ready = true
        engine?.setOnUtteranceProgressListener(Progress())
        engine?.setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build(),
        )
      } else {
        engine = null
      }
      result = engine
      actions = waiting.toList()
      waiting.clear()
    }
    actions.forEach { it(result) }
  }

  private fun offlineVoices(tts: TextToSpeech?): List<Voice> =
    tts?.voices.orEmpty().filter {
      !it.isNetworkConnectionRequired &&
        TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty()
    }

  override fun installedLocales(promise: Promise) = withEngine { tts ->
    val locales = offlineVoices(tts).map { it.locale.toLanguageTag() }.distinct().sorted()
    promise.resolve(Arguments.fromList(locales))
  }

  override fun speak(text: String, locale: String, rate: Double, promise: Promise) =
    withEngine { tts ->
      val voice =
        offlineVoices(tts)
          .filter { it.locale.toLanguageTag() == locale }
          .maxByOrNull { it.quality }
      if (tts == null || voice == null) {
        promise.reject("voice_missing", "No offline voice for $locale")
        return@withEngine
      }
      val id = UUID.randomUUID().toString()
      tts.voice = voice
      tts.setSpeechRate(rate.toFloat())
      pending[id] = promise
      if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) {
        pending.remove(id)?.reject("unknown", "Speech playback could not start")
      }
    }

  override fun stop(promise: Promise) {
    synchronized(this) { if (ready) engine?.stop() }
    promise.resolve(null)
  }

  override fun openVoiceInstaller(promise: Promise) {
    val intent =
      Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    try {
      context.startActivity(intent)
      promise.resolve(true)
    } catch (_: android.content.ActivityNotFoundException) {
      promise.resolve(false)
    }
  }

  private inner class Progress : UtteranceProgressListener() {
    override fun onStart(utteranceId: String) = Unit

    override fun onDone(utteranceId: String) {
      pending.remove(utteranceId)?.resolve("finished")
    }

    override fun onStop(utteranceId: String, interrupted: Boolean) {
      pending.remove(utteranceId)?.resolve("stopped")
    }

    @Deprecated("Required by the base class")
    override fun onError(utteranceId: String) {
      pending.remove(utteranceId)?.reject("unknown", "Speech playback failed")
    }

    override fun onError(utteranceId: String, errorCode: Int) {
      pending.remove(utteranceId)?.reject("unknown", "Speech playback error $errorCode")
    }
  }

  companion object {
    const val NAME = "VozPlayback"
  }
}
