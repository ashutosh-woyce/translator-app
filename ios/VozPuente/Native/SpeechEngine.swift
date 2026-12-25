import AVFoundation
import Speech
import UIKit

/// On-device speech recognition. All state is confined to the main queue.
/// Audio never leaves the phone: requests always require on-device recognition.
@objc public final class SpeechEngine: NSObject {
  /// (type, sessionId, text, level, code)
  @objc public var onEvent: ((String, String, String, Double, String) -> Void)?

  private let audioEngine = AVAudioEngine()
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var task: SFSpeechRecognitionTask?
  private var recognizer: SFSpeechRecognizer?
  private var sessionId: String?
  private var lastText = ""
  private var stopping = false

  @objc public override init() {
    super.init()
    let center = NotificationCenter.default
    center.addObserver(
      self, selector: #selector(audioInterrupted(_:)),
      name: AVAudioSession.interruptionNotification, object: nil)
    // Posted when the input route changes under us, for example a headset is unplugged.
    center.addObserver(
      self, selector: #selector(engineReconfigured(_:)),
      name: .AVAudioEngineConfigurationChange, object: audioEngine)
  }

  deinit { NotificationCenter.default.removeObserver(self) }

  // MARK: Permission

  @objc public func permission() -> String {
    let microphone = AVAudioApplication.shared.recordPermission
    let speech = SFSpeechRecognizer.authorizationStatus()
    if microphone == .denied || speech == .denied || speech == .restricted { return "blocked" }
    if microphone == .granted && speech == .authorized { return "granted" }
    return "undetermined"
  }

  @objc public func requestPermission(_ done: @escaping (String) -> Void) {
    AVAudioApplication.requestRecordPermission { granted in
      guard granted else {
        DispatchQueue.main.async { done(self.permission()) }
        return
      }
      SFSpeechRecognizer.requestAuthorization { _ in
        DispatchQueue.main.async { done(self.permission()) }
      }
    }
  }

  // MARK: Languages

  @objc public func status(_ locale: String) -> String {
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)) else {
      return "unsupported"
    }
    return recognizer.supportsOnDeviceRecognition ? "installed" : "manual"
  }

  // MARK: Session

  /// `done` receives an error code, or nil when listening has started.
  @objc public func start(_ id: String, locale: String, done: @escaping (String?) -> Void) {
    DispatchQueue.main.async { done(self.begin(id, locale: locale)) }
  }

  private func begin(_ id: String, locale: String) -> String? {
    tearDown()
    guard permission() == "granted" else { return "mic_denied" }
    guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: locale)) else {
      return "speech_unavailable"
    }
    guard recognizer.supportsOnDeviceRecognition else { return "speech_language_missing" }

    let request = SFSpeechAudioBufferRecognitionRequest()
    request.requiresOnDeviceRecognition = true
    request.shouldReportPartialResults = true
    request.addsPunctuation = true
    request.taskHint = .dictation

    do {
      let session = AVAudioSession.sharedInstance()
      try session.setCategory(
        .playAndRecord, mode: .default,
        options: [.duckOthers, .defaultToSpeaker, .allowBluetoothHFP])
      try session.setActive(true, options: .notifyOthersOnDeactivation)

      let input = audioEngine.inputNode
      let format = input.outputFormat(forBus: 0)
      guard format.sampleRate > 0, format.channelCount > 0 else { return "speech_unavailable" }
      input.installTap(onBus: 0, bufferSize: 2048, format: format) { [weak self] buffer, _ in
        request.append(buffer)
        let level = SpeechEngine.level(of: buffer)
        DispatchQueue.main.async {
          guard let self, self.sessionId == id, !self.stopping else { return }
          self.onEvent?("level", id, "", level, "")
        }
      }
      audioEngine.prepare()
      try audioEngine.start()
    } catch {
      stopAudio()
      return "speech_unavailable"
    }

    self.recognizer = recognizer
    self.request = request
    sessionId = id
    lastText = ""
    stopping = false
    task = recognizer.recognitionTask(with: request) { [weak self] result, error in
      let text = result?.bestTranscription.formattedString
      let isFinal = result?.isFinal ?? false
      let failed = error != nil
      DispatchQueue.main.async {
        self?.received(id, text: text, isFinal: isFinal, failed: failed)
      }
    }
    return nil
  }

  private func received(_ id: String, text: String?, isFinal: Bool, failed: Bool) {
    guard sessionId == id else { return }
    if let text, !text.isEmpty { lastText = text }
    if isFinal || failed {
      finish(id)
    } else if text != nil {
      onEvent?("partial", id, lastText, 0, "")
    }
  }

  /// Ends the session. Words already heard are kept, even when the recognizer reports an error.
  private func finish(_ id: String) {
    let text = lastText
    let asked = stopping
    tearDown()
    if text.isEmpty && !asked {
      onEvent?("error", id, "", 0, "no_speech")
    } else {
      onEvent?("final", id, text, 0, "")
    }
  }

  @objc public func stop() {
    DispatchQueue.main.async {
      guard let id = self.sessionId, !self.stopping else { return }
      self.stopping = true
      self.stopAudio()
      self.request?.endAudio()
      // The recognizer normally answers at once. Never leave the app waiting if it doesn't.
      DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
        if self.sessionId == id { self.finish(id) }
      }
    }
  }

  @objc public func cancel(_ done: @escaping () -> Void) {
    DispatchQueue.main.async {
      self.tearDown()
      done()
    }
  }

  @objc public func setKeepAwake(_ on: Bool) {
    DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
  }

  private func stopAudio() {
    audioEngine.inputNode.removeTap(onBus: 0)
    if audioEngine.isRunning { audioEngine.stop() }
  }

  private func tearDown() {
    guard sessionId != nil || task != nil else { return }
    sessionId = nil
    stopping = false
    stopAudio()
    task?.cancel()
    task = nil
    request = nil
    recognizer = nil
    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
  }

  // MARK: Interruptions

  @objc private func audioInterrupted(_ note: Notification) {
    guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
      AVAudioSession.InterruptionType(rawValue: raw) == .began
    else { return }
    interrupt()
  }

  @objc private func engineReconfigured(_ note: Notification) { interrupt() }

  private func interrupt() {
    DispatchQueue.main.async {
      guard let id = self.sessionId, !self.stopping else { return }
      // Starting the engine can itself post a configuration change while audio keeps flowing.
      if self.audioEngine.isRunning { return }
      self.tearDown()
      self.onEvent?("error", id, "", 0, "interrupted")
    }
  }

  // MARK: Level

  /// Loudness from 0 to 1, mapped from -50...0 dBFS.
  private static func level(of buffer: AVAudioPCMBuffer) -> Double {
    guard let samples = buffer.floatChannelData?[0], buffer.frameLength > 0 else { return 0 }
    var sum: Float = 0
    for index in 0..<Int(buffer.frameLength) { sum += samples[index] * samples[index] }
    let rms = sqrt(sum / Float(buffer.frameLength))
    let decibels = 20 * log10(max(rms, 0.000_01))
    return Double(min(max((decibels + 50) / 50, 0), 1))
  }
}
