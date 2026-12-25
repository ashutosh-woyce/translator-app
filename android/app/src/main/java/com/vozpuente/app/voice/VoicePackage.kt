package com.vozpuente.app.voice

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

class VoicePackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    when (name) {
      SpeechModule.NAME -> SpeechModule(reactContext)
      TranslatorModule.NAME -> TranslatorModule(reactContext)
      PlaybackModule.NAME -> PlaybackModule(reactContext)
      else -> null
    }

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    listOf(SpeechModule.NAME, TranslatorModule.NAME, PlaybackModule.NAME).associateWith { name ->
      ReactModuleInfo(
        name,
        name,
        canOverrideExistingModule = false,
        needsEagerInit = false,
        isCxxModule = false,
        isTurboModule = true,
      )
    }
  }
}
