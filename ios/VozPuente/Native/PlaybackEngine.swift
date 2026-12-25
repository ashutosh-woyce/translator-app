import AVFoundation

/// Speaks text with voices installed on the phone.
@objc public final class PlaybackEngine: NSObject, AVSpeechSynthesizerDelegate {
  private let synthesizer = AVSpeechSynthesizer()
  private var pending: [ObjectIdentifier: (String) -> Void] = [:]

  @objc public override init() {
    super.init()
    synthesizer.delegate = self
  }

  @objc public func installedLocales() -> [String] {
    Array(Set(AVSpeechSynthesisVoice.speechVoices().map(\.language))).sorted()
  }

  /// `done` receives (result, errorCode); exactly one is set.
  @objc public func speak(
    _ text: String, locale: String, rate: Double, done: @escaping (String?, String?) -> Void
  ) {
    DispatchQueue.main.async {
      let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == locale }
      guard let voice = voices.max(by: { $0.quality.rawValue < $1.quality.rawValue }) else {
        done(nil, "voice_missing")
        return
      }
      if self.synthesizer.isSpeaking { self.synthesizer.stopSpeaking(at: .immediate) }
      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .spokenAudio, options: .duckOthers)
        try session.setActive(true)
      } catch {
        done(nil, "unknown")
        return
      }
      let utterance = AVSpeechUtterance(string: text)
      utterance.voice = voice
      utterance.rate = AVSpeechUtteranceDefaultSpeechRate * Float(rate)
      self.pending[ObjectIdentifier(utterance)] = { done($0, nil) }
      self.synthesizer.speak(utterance)
    }
  }

  @objc public func stop(_ done: @escaping () -> Void) {
    DispatchQueue.main.async {
      if self.synthesizer.isSpeaking { self.synthesizer.stopSpeaking(at: .immediate) }
      done()
    }
  }

  private func settle(_ utterance: AVSpeechUtterance, _ result: String) {
    DispatchQueue.main.async {
      self.pending.removeValue(forKey: ObjectIdentifier(utterance))?(result)
      if result == "finished" && self.pending.isEmpty {
        // Lets music that was turned down return to normal.
        try? AVAudioSession.sharedInstance().setActive(
          false, options: .notifyOthersOnDeactivation)
      }
    }
  }

  public func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance
  ) { settle(utterance, "finished") }

  public func speechSynthesizer(
    _ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance
  ) { settle(utterance, "stopped") }
}
