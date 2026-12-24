package expo.modules.imotaratvspeech

import android.content.Context
import android.hardware.camera2.CameraManager
import android.hardware.usb.UsbConstants
import android.hardware.usb.UsbManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.view.View
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Android TV / Google TV device checks for voice + self-view (board #290, 20 Dec 2026).
//
// TV voice uses the PHONE path (record → /api/voice/transcribe, useTvMicInput):
//   • no USB mic ⇒ recording with VOICE_RECOGNITION opens the REMOTE's mic (~0.3 s on
//     the owner's Haier TV, no cut-off at pauses);
//   • a USB webcam / USB mic ⇒ chosen via usbMicId().
// Google's TV speech service was tried first and dropped: on the owner's TV it ended
// every turn ~1 s into any pause and the remote's voice arrived 2–4 s late.
//
// PRIVACY: these functions read device lists only — no audio, no pictures.
class ImotaraTvSpeechModule : Module() {
  @Volatile private var lastHasCamera = false
  private val cameraLookupBusy = java.util.concurrent.atomic.AtomicBoolean(false)

  override fun definition() = ModuleDefinition {
    Name("ImotaraTvSpeech")

    // Device id (as a string, for expo-audio's recorder.setInput) of the first USB mic —
    // e.g. a webcam's mic — or null. Read fresh each time: it can be plugged in or out.
    Function("usbMicId") {
      val ctx = appContext.reactContext ?: return@Function null
      val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      am.getDevices(AudioManager.GET_DEVICES_INPUTS).firstOrNull {
        it.type == AudioDeviceInfo.TYPE_USB_DEVICE || it.type == AudioDeviceInfo.TYPE_USB_HEADSET
      }?.id?.toString()
    }

    // Which device THIS app is recording from right now, e.g. "11 USB-Audio - Kreo Owl Camera"
    // or "25 remote-submix" (the remote) — a device name only, never sound. null if not recording.
    Function("recordingDevice") {
      val ctx = appContext.reactContext ?: return@Function null
      val am = ctx.getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val d = am.activeRecordingConfigurations.firstOrNull()?.audioDevice ?: return@Function null
      "${d.type} ${d.productName}"
    }

    // TV remote arrows: make DOWN from one view go to another (both React view tags).
    // React Native does not pass `nextFocusDown` on to a text box on Android, so Android's own
    // arrow search skipped the "Sign in" button under the password box (emulator, 20 Dec).
    AsyncFunction("linkFocusDown") { fromTag: Int, toTag: Int ->
      val from = appContext.findView<View>(fromTag) ?: return@AsyncFunction false
      from.nextFocusDownId = toTag
      true
    }.runOnQueue(Queues.MAIN)

    // True when the TV has any camera (on a TV that means a plugged-in USB webcam).
    // 🔴 NEVER asks the camera service on the calling (JS) thread. 24 Dec 2026, owner's Haier TV
    // (Android 11): its camera service had gone stuck (a USB webcam was plugged in and out on
    // 20–21 Dec) and cameraIdList NEVER returned ⇒ the JS thread froze in the first chat render ⇒
    // Imotara opened to an empty grey screen, every time, with no error anywhere.
    // Now: return the last answer at once (false until known) and refresh it on a background thread.
    // At most ONE lookup at a time, so a stuck service ties up one thread and no more. The 5 s
    // re-check in TvSelfView picks up the fresh answer.
    Function("hasCamera") {
      val ctx = appContext.reactContext ?: return@Function false
      if (cameraLookupBusy.compareAndSet(false, true)) {
        Thread({
          try {
            val cm = ctx.getSystemService(Context.CAMERA_SERVICE) as CameraManager
            lastHasCamera = cm.cameraIdList.isNotEmpty()
          } catch (_: Throwable) {
            lastHasCamera = false
          } finally {
            cameraLookupBusy.set(false)
          }
        }, "imotara-camera-check").apply { isDaemon = true }.start()
      }
      lastHasCamera
    }

    // True when a USB VIDEO device (a webcam) is plugged in, read from the USB device list —
    // NOT from the camera service. Lets the app notice "webcam plugged in, but the TV's camera
    // system never offers it" (owner's Haier TV 24 Dec 2026: fixed by another USB port).
    // Listing devices needs no permission and opens nothing. PRIVACY: no pictures, no sound.
    Function("usbCameraPlugged") {
      val ctx = appContext.reactContext ?: return@Function false
      try {
        val um = ctx.getSystemService(Context.USB_SERVICE) as? UsbManager ?: return@Function false
        um.deviceList.values.any { d ->
          d.deviceClass == UsbConstants.USB_CLASS_VIDEO ||
            (0 until d.interfaceCount).any { d.getInterface(it).interfaceClass == UsbConstants.USB_CLASS_VIDEO }
        }
      } catch (_: Throwable) { false }
    }
  }
}
