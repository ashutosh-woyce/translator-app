import SwiftUI
import Translation
import UIKit

/// Apple's on-device translation. On iOS 18 a session exists only inside SwiftUI's
/// `translationTask`, so each direction keeps a tiny invisible view attached to the window
/// and runs its queue of jobs inside that task.
@objc public final class TranslatorEngine: NSObject {
  @MainActor private var channels: [String: TranslationChannel] = [:]

  @objc public func status(_ done: @escaping (String) -> Void) {
    Task { done(await Self.currentStatus()) }
  }

  private static func currentStatus() async -> String {
    let english = Locale.Language(identifier: "en")
    let spanish = Locale.Language(identifier: "es")
    switch await LanguageAvailability().status(from: english, to: spanish) {
    case .installed: return "installed"
    case .supported: return "downloadable"
    default: return "unsupported"
    }
  }

  /// `done` receives an error code, or nil on success. iOS shows its own download sheet.
  @objc public func download(_ done: @escaping (String?) -> Void) {
    Task { @MainActor in
      guard let channel = self.channel(from: "en", to: "es") else {
        done("download_failed")
        return
      }
      do {
        try await channel.run { try await $0.prepareTranslation() }
      } catch is CancellationError {
        done("cancelled")
        return
      } catch {
        done("download_failed")
        return
      }
      // Dismissing Apple's sheet isn't always reported as an error.
      done(await Self.currentStatus() == "installed" ? nil : "cancelled")
    }
  }

  /// `done` receives (translation, errorCode); exactly one is set.
  @objc public func translate(
    _ text: String, from: String, to: String, done: @escaping (String?, String?) -> Void
  ) {
    Task { @MainActor in
      // Without this check iOS would open its download sheet in the middle of a conversation.
      guard await Self.currentStatus() == "installed" else {
        done(nil, "translation_language_missing")
        return
      }
      guard let channel = self.channel(from: from, to: to) else {
        done(nil, "translation_failed")
        return
      }
      do {
        var output = ""
        try await channel.run { output = try await $0.translate(text).targetText }
        done(output, nil)
      } catch {
        done(nil, "translation_failed")
      }
    }
  }

  @MainActor private func channel(from: String, to: String) -> TranslationChannel? {
    let key = "\(from)-\(to)"
    let channel = channels[key] ?? TranslationChannel(from: from, to: to)
    guard channel.attach() else { return nil }
    channels[key] = channel
    return channel
  }
}

@MainActor
private final class TranslationChannel: ObservableObject {
  typealias Work = (TranslationSession) async throws -> Void
  private struct Job {
    let work: Work
    let continuation: CheckedContinuation<Void, Error>
  }

  @Published var configuration: TranslationSession.Configuration?
  private let source: Locale.Language
  private let target: Locale.Language
  private var jobs: [Job] = []
  private var wake: CheckedContinuation<Void, Never>?
  private var generation = 0
  private var running = false
  private var host: UIViewController?

  init(from: String, to: String) {
    source = Locale.Language(identifier: from)
    target = Locale.Language(identifier: to)
  }

  /// Puts the invisible view into the front window. Returns false when there is no window.
  func attach() -> Bool {
    if let host, host.view.window != nil { return true }
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    guard let root = scenes.flatMap(\.windows).first(where: \.isKeyWindow)?.rootViewController
    else { return false }
    host?.view.removeFromSuperview()
    host?.removeFromParent()
    let controller = UIHostingController(rootView: TranslationHostView(channel: self))
    controller.view.frame = CGRect(x: 0, y: 0, width: 1, height: 1)
    controller.view.backgroundColor = .clear
    controller.view.isUserInteractionEnabled = false
    controller.view.accessibilityElementsHidden = true
    root.addChild(controller)
    root.view.addSubview(controller.view)
    controller.didMove(toParent: root)
    host = controller
    return true
  }

  func run(_ work: @escaping Work) async throws {
    try await withCheckedThrowingContinuation { continuation in
      jobs.append(Job(work: work, continuation: continuation))
      if running {
        signal()
      } else if configuration == nil {
        configuration = TranslationSession.Configuration(source: source, target: target)
      } else {
        configuration?.invalidate()
      }
    }
  }

  /// Runs inside `translationTask` for as long as its session is valid.
  func serve(_ session: TranslationSession) async {
    generation += 1
    let mine = generation
    running = true
    signal()
    while !Task.isCancelled && mine == generation {
      if jobs.isEmpty {
        await withTaskCancellationHandler {
          await withCheckedContinuation { continuation in
            if Task.isCancelled { continuation.resume() } else { wake = continuation }
          }
        } onCancel: {
          Task { @MainActor in self.signal() }
        }
        continue
      }
      let job = jobs.removeFirst()
      do {
        try await job.work(session)
        job.continuation.resume()
      } catch {
        job.continuation.resume(throwing: error)
      }
    }
    guard mine == generation else { return }
    running = false
    // A job may have arrived just as this session ended; ask for a new one.
    if !jobs.isEmpty { configuration?.invalidate() }
  }

  private func signal() {
    let waiting = wake
    wake = nil
    waiting?.resume()
  }
}

private struct TranslationHostView: View {
  @ObservedObject var channel: TranslationChannel

  var body: some View {
    Color.clear.translationTask(channel.configuration) { session in
      await channel.serve(session)
    }
  }
}
