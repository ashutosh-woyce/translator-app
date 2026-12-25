package com.vozpuente.app.voice

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.ModelDownloadListener
import android.speech.RecognitionListener
import android.speech.RecognitionSupport
import android.speech.RecognitionSupportCallback
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.WindowManager
import androidx.annotation.RequiresApi
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import com.vozpuente.app.specs.NativeSpeechSpec

/**
 * On-device speech recognition. Only the on-device recognizer is ever created, so audio never
 * leaves the phone. All state is confined to the main thread, as SpeechRecognizer requires.
 */
class SpeechModule(private val context: ReactApplicationContext) : NativeSpeechSpec(context) {
  private val main = Handler(Looper.getMainLooper())
  private var recognizer: SpeechRecognizer? = null
  private var sessionId: String? = null
  private var lastText = ""
  private var stopping = false

  /** Android 12 can't report installed languages, so remember the ones that failed. */
  private val missingLocales = mutableSetOf<String>()

  override fun getName() = NAME

  override fun invalidate() {
    main.post { tearDown() }
    super.invalidate()
  }

  // Permission

  private val prefs
    get() = context.getSharedPreferences("voz_native", Context.MODE_PRIVATE)

  private fun permissionState(): String {
    val permission = Manifest.permission.RECORD_AUDIO
    if (context.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) return "granted"
    if (!prefs.getBoolean(ASKED, false)) return "undetermined"
    val canAskAgain =
      context.currentActivity?.shouldShowRequestPermissionRationale(permission) ?: false
    return if (canAskAgain) "denied" else "blocked"
  }

  override fun permission(promise: Promise) = promise.resolve(permissionState())

  override fun requestPermission(promise: Promise) {
    val activity = context.currentActivity as? PermissionAwareActivity
    if (activity == null || permissionState() == "granted") {
      promise.resolve(permissionState())
      return
    }
    val listener = PermissionListener { code, _, results ->
      if (code != REQUEST_CODE) return@PermissionListener false
      // An empty result means the prompt was dismissed without an answer.
      if (results.isNotEmpty()) prefs.edit().putBoolean(ASKED, true).apply()
      promise.resolve(permissionState())
      true
    }
    main.post {
      activity.requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), REQUEST_CODE, listener)
    }
  }

  // Languages

  private fun intentFor(locale: String) =
    Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, locale)
      putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
    }

  override fun status(locale: String, promise: Promise) {
    if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
      promise.resolve("unsupported")
      return
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.resolve(if (locale in missingLocales) "manual" else "installed")
      return
    }
    main.post { checkSupport(locale) { promise.resolve(it) } }
  }

  @RequiresApi(Build.VERSION_CODES.TIRAMISU)
  private fun checkSupport(locale: String, done: (String) -> Unit) {
    val checker = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
    checker.checkRecognitionSupport(
      intentFor(locale),
      context.mainExecutor,
      object : RecognitionSupportCallback {
        override fun onSupportResult(support: RecognitionSupport) {
          checker.destroy()
          fun List<String>.has() = any { it.equals(locale, ignoreCase = true) }
          done(
            when {
              support.installedOnDeviceLanguages.has() -> "installed"
              support.pendingOnDeviceLanguages.has() -> "downloading"
              support.supportedOnDeviceLanguages.has() -> "downloadable"
              else -> "unsupported"
            },
          )
        }

        override fun onError(error: Int) {
          checker.destroy()
          done("unsupported")
        }
      },
    )
  }

  override fun download(locale: String, promise: Promise) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
      promise.reject("speech_language_missing", "Add this language in system settings")
      return
    }
    main.post {
      val downloader = SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
        // Android 13 reports nothing back; status() shows when it is done.
        downloader.triggerModelDownload(intentFor(locale))
        promise.resolve(null)
        main.postDelayed({ downloader.destroy() }, 5_000)
        return@post
      }
      downloader.triggerModelDownload(
        intentFor(locale),
        context.mainExecutor,
        object : ModelDownloadListener {
          private var settled = false

          private fun settle(action: () -> Unit) {
            if (settled) return
            settled = true
            action()
            downloader.destroy()
          }

          override fun onProgress(completedPercent: Int) = Unit

          override fun onSuccess() = settle { promise.resolve(null) }

          override fun onScheduled() = settle { promise.resolve(null) }

          override fun onError(error: Int) = settle {
            // Android reports a client error when its own download prompt is dismissed.
            val code =
              if (error == SpeechRecognizer.ERROR_CLIENT) "cancelled" else "download_failed"
            promise.reject(code, "Speech download error $error")
          }
        },
      )
    }
  }

  // Session

  override fun start(sessionId: String, locale: String, promise: Promise) {
    main.post {
      tearDown()
      if (permissionState() != "granted") {
        promise.reject("mic_denied", "Microphone permission is missing")
        return@post
      }
      if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(context)) {
        promise.reject("speech_unavailable", "No on-device recognizer")
        return@post
      }
      this.sessionId = sessionId
      lastText = ""
      stopping = false
      recognizer =
        SpeechRecognizer.createOnDeviceSpeechRecognizer(context).apply {
          setRecognitionListener(Listener(sessionId, locale))
          startListening(intentFor(locale))
        }
      promise.resolve(null)
    }
  }

  override fun stop(promise: Promise) {
    main.post {
      val id = sessionId
      if (id != null && !stopping) {
        stopping = true
        recognizer?.stopListening()
        // The recognizer normally answers at once. Never leave the app waiting if it doesn't.
        main.postDelayed({ if (sessionId == id) finish(id) }, 3_000)
      }
      promise.resolve(null)
    }
  }

  override fun cancel(promise: Promise) {
    main.post {
      tearDown()
      promise.resolve(null)
    }
  }

  override fun setKeepAwake(on: Boolean, promise: Promise) {
    main.post {
      val window = context.currentActivity?.window
      if (on) window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      else window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      promise.resolve(null)
    }
  }

  private fun tearDown() {
    sessionId = null
    stopping = false
    recognizer?.cancel()
    recognizer?.destroy()
    recognizer = null
  }

  /** Ends the session. Words already heard are kept, even when the recognizer reports an error. */
  private fun finish(id: String, code: String = "no_speech") {
    val text = lastText
    val asked = stopping
    tearDown()
    if (text.isEmpty() && !asked) send("error", id, code = code) else send("final", id, text = text)
  }

  private fun send(
    type: String,
    id: String,
    text: String = "",
    level: Double = 0.0,
    code: String = "",
  ) {
    emitOnSpeechEvent(
      Arguments.createMap().apply {
        putString("type", type)
        putString("sessionId", id)
        putString("text", text)
        putDouble("level", level)
        putString("code", code)
      },
    )
  }

  private inner class Listener(private val id: String, private val locale: String) :
    RecognitionListener {
    private val current
      get() = sessionId == id

    private fun textOf(results: Bundle?) =
      results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()

    override fun onPartialResults(partialResults: Bundle?) {
      val text = textOf(partialResults)
      if (!current || text.isEmpty()) return
      lastText = text
      send("partial", id, text = text)
    }

    override fun onResults(results: Bundle?) {
      if (!current) return
      textOf(results).takeIf { it.isNotEmpty() }?.let { lastText = it }
      finish(id)
    }

    override fun onRmsChanged(rmsdB: Float) {
      // The recognizer reports roughly -2 to 10.
      if (current && !stopping) {
        send("level", id, level = ((rmsdB + 2f) / 12f).coerceIn(0f, 1f).toDouble())
      }
    }

    override fun onError(error: Int) {
      if (!current) return
      when (error) {
        SpeechRecognizer.ERROR_NO_MATCH,
        SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> finish(id)
        SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> finish(id, "mic_denied")
        SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED,
        SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE -> {
          missingLocales.add(locale)
          finish(id, "speech_language_missing")
        }
        SpeechRecognizer.ERROR_AUDIO -> finish(id, "interrupted")
        else -> finish(id, "speech_unavailable")
      }
    }

    override fun onReadyForSpeech(params: Bundle?) = Unit

    override fun onBeginningOfSpeech() = Unit

    override fun onBufferReceived(buffer: ByteArray?) = Unit

    override fun onEndOfSpeech() = Unit

    override fun onEvent(eventType: Int, params: Bundle?) = Unit
  }

  companion object {
    const val NAME = "VozSpeech"
    private const val ASKED = "asked_microphone"
    private const val REQUEST_CODE = 4201
  }
}
