package expo.modules.imotaratvspeech

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Speech-to-text on Android TV / Google TV through the SYSTEM speech service
// (board #290, 20 Dec 2026).
//
// WHY: a TV has no microphone of its own. Proven on the owner's Haier TV
// (Android 11) on 20 Dec: the "built-in mic" input gives a flat fake signal, and
// the remote's mic is only reachable through Google's speech service. With
// SpeechRecognizer the remote's mic opened in 829 ms and Bengali came back as
// Bengali script. So on TV the app asks the system for the words instead of
// recording audio and uploading it.
//
// PRIVACY: the module returns the recognised TEXT to JS and nothing else; it
// keeps no audio and logs no words.
//
// Phones keep using the existing record → /api/voice/transcribe path; this
// module is only called when Platform.isTV.
class ImotaraTvSpeechModule : Module() {
  private var recognizer: SpeechRecognizer? = null
  // Diagnostics — NUMBERS ONLY (never words): loudest level heard and timings.
  private var maxRms = -100f
  private var startedAt = 0L
  private var readyAt = -1L
  private var speechAt = -1L

  override fun definition() = ModuleDefinition {
    Name("ImotaraTvSpeech")

    Events("onReady", "onSpeechStart", "onPartial", "onResult", "onError", "onEnd")

    Function("isAvailable") {
      val ctx = appContext.reactContext ?: return@Function false
      SpeechRecognizer.isRecognitionAvailable(ctx)
    }

    // lang: a BCP-47 tag such as "bn-IN", or "" for the TV's own language.
    AsyncFunction("start") { lang: String ->
      val ctx = appContext.reactContext ?: throw IllegalStateException("no context")
      destroy()
      maxRms = -100f; readyAt = -1L; speechAt = -1L
      startedAt = System.currentTimeMillis()
      val sr = SpeechRecognizer.createSpeechRecognizer(ctx)
      recognizer = sr
      sr.setRecognitionListener(object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) {
          readyAt = System.currentTimeMillis() - startedAt
          sendEvent("onReady", mapOf<String, Any>())
        }
        override fun onBeginningOfSpeech() {
          speechAt = System.currentTimeMillis() - startedAt
          sendEvent("onSpeechStart", mapOf<String, Any>())
        }
        override fun onRmsChanged(rmsdB: Float) { if (rmsdB > maxRms) maxRms = rmsdB }
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() {}
        override fun onError(error: Int) {
          sendEvent("onError", mapOf("code" to error, "diag" to diag()))
          sendEvent("onEnd", mapOf<String, Any>())
          destroy()
        }
        override fun onResults(results: Bundle?) {
          val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: ""
          sendEvent("onResult", mapOf("text" to text, "diag" to diag()))
          sendEvent("onEnd", mapOf<String, Any>())
          destroy()
        }
        override fun onPartialResults(partialResults: Bundle?) {
          val text = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull() ?: return
          sendEvent("onPartial", mapOf("text" to text))
        }
        override fun onEvent(eventType: Int, params: Bundle?) {}
      })
      val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        // Same extras as the 20 Dec test that worked on the owner's TV.
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        if (lang.isNotBlank()) putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
        // Owner 20 Dec: it stopped while he still had more to say. Ask for a longer pause
        // allowance (a service may ignore these; harmless if it does). The remote's ~2.5 s
        // warm-up counts inside the minimum length.
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
        putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 5000L)
      }
      sr.startListening(intent)
    }.runOnQueue(Queues.MAIN)

    // Ends listening; the words heard so far still arrive as onResult.
    AsyncFunction("stop") {
      recognizer?.stopListening()
      Unit
    }.runOnQueue(Queues.MAIN)

    // Throws the turn away: no onResult.
    AsyncFunction("cancel") {
      recognizer?.cancel()
      destroy()
    }.runOnQueue(Queues.MAIN)

    OnDestroy { destroy() }
  }

  private fun diag(): String =
    "ready_ms=$readyAt speech_ms=$speechAt total_ms=${System.currentTimeMillis() - startedAt} max_db=${maxRms.toInt()}"

  // SpeechRecognizer must be touched on the main thread; OnDestroy may not be.
  private fun destroy() {
    val sr = recognizer ?: return
    recognizer = null
    val run = Runnable { try { sr.destroy() } catch (_: Throwable) {} }
    if (Looper.myLooper() == Looper.getMainLooper()) run.run() else Handler(Looper.getMainLooper()).post(run)
  }
}
