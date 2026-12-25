# VozPuente: design

Status: approved 2026-12-25; minimum iOS lowered from 26 to 18 the same day at the owner's choice, so the owner's iPhone XR can run the app
Date: 2026-12-25

## Intent

VozPuente is a two-way English ↔ Spanish voice translator for iPhone and Android. It helps two people who don't share a language get through a real conversation: an appointment, directions, a purchase. (That purpose is our reading of the prototype.)

The reference is a clickable design prototype: https://claude.ai/artifact/ADXqSrqrXBKwcuQD7Dboe7. Its full source, including layout, colors, icons and sample phrases, is saved at `docs/reference/vozpuente-prototype.dc.html`; the other artboards only show that same component on a different platform or starting screen. Its listening and translation are simulated with scripted phrases. This project keeps its screens, flows and look, and makes everything real.

## Decided by the owner

- React Native CLI, not Expo. TypeScript. One shared codebase for Android and iOS.
- Speech recognition and translation happen on the phone, free per use, and work offline once languages are downloaded.
- No accounts, sync, backend or push notifications. These replace the matching items in the original brief.
- Every control works. No placeholders.
- Light and dark themes, accessibility, localization, tests, and build instructions for APK, AAB and IPA.

## Goals

1. A first-time user can finish setup and hear a real spoken translation.
2. Once the translation, speech and voice downloads are installed, every feature works in airplane mode.
3. Spoken audio and translated text are never sent to a server by the app.
4. All six prototype screens (Speak, Listening, Type, Face to face, Phrases, Settings) exist with the behavior described here. Where this document and the prototype differ, this document wins.

## Non-goals

Accounts, sync, push, analytics, ads, payments, other languages, camera translation, conversation transcripts, landscape phone layouts, and home screen widgets.

## Anti-goals

- Falling back silently to online speech recognition.
- Showing a failure as if it were a translation.
- A setup that traps someone who refuses the microphone. Typing must still work.

## Approaches considered

**Product approach** (owner picked 1):

1. On-device, no account. Private, offline, no running cost. Translations may be less natural than a cloud service's.
2. On-device plus optional sign-in. Adds phrase sync, a Firebase project and account deletion.
3. Cloud translation and accounts. Likely the best quality, but needs internet, a server and a paid service.

**Translation engine** (our call):

| Option | Trade-off |
|---|---|
| **Apple Translation on iOS, Google ML Kit on Android (chosen)** | Two engines, so wording can differ between platforms. Requires iOS 18. No Google branding on iOS. |
| ML Kit on both | One engine, iOS 15.5+. Its iOS pods exclude arm64 simulators, and the installed iOS 27.2 runtime is arm64 only, so it could not run in a simulator on the development Mac. |

**Native access** (our call): small Turbo Modules written in this project, instead of community packages. The speech, translation and playback packages we looked at vary in upkeep (`react-native-tts` was last published in June 2024), and none gives one consistent set of download states and errors.

## Platform requirements

| | iOS | Android |
|---|---|---|
| Minimum | iOS 18.0 | API 31 (Android 12) |
| Translation | `TranslationSession` from SwiftUI's `.translationTask` | `com.google.mlkit:translate` 17.0.3 |
| Speech | `SFSpeechRecognizer` with `requiresOnDeviceRecognition = true` | `createOnDeviceSpeechRecognizer` |
| Playback | `AVSpeechSynthesizer` | `TextToSpeech` |
| Permissions | Microphone and speech recognition | `RECORD_AUDIO`; `INTERNET` for language downloads |

- **iOS translation.** On iOS 18 a session comes only from `.translationTask`, so the module hosts a small SwiftUI view and uses its session for downloads (`prepareTranslation()`) and for translating. iOS shows its own download sheet and reports no progress to the app.
- **iOS speech languages.** This API can't download them. If `supportsOnDeviceRecognition` is false for a language, the app explains how to add it in iPhone settings. The exact steps are confirmed on the test phone.
- **Android speech downloads.** `triggerModelDownload` and `checkRecognitionSupport` need API 33. On API 31–32, use a speech language if it is already installed; otherwise explain how to add it in system settings.
- **Android speech deprecation.** The docs mark `createOnDeviceSpeechRecognizer` as deprecated in a future API level, in favor of an offline *preference*. A preference doesn't guarantee audio stays on the phone, so keep the on-device call and isolate it in the speech module.
- **Voices.** Only voices that are installed and work offline are used. A voice that needs the network would send text off the phone. If none is installed for a language, that counts as "No voice available": Android opens the system's voice installer, and iOS explains where to add one in Settings.
- **Phones without on-device speech.** Speak and Face to face explain this and point to Type. There is no online fallback.

### Google attribution (Android)

ML Kit's terms require apps to follow Google's Cloud Translation attribution rules "as far as they apply to applications". We take the cautious reading on Android:

- Google's official "powered by Google Translate" graphic beside every translation result, including live results, Face to face and Phrases.
- The Type button reads "Translate with Google".
- Settings → About carries Google's required disclaimer and link.

Use Google's official artwork, unmodified. The owner should confirm this reading before release. It does not apply on iOS.

## Screens

Navigation: a first-run setup, then four bottom tabs (Speak, Type, Face to face, Saved). Settings opens from the top-right button on every tab. Listening is a state of Speak, not a separate route.

### Setup (new; first run only)

1. **Your language:** English or Español, preselected from the phone. Sets the interface language and the starting direction (from the user's language).
2. **Microphone:** says why it's needed, then triggers the system prompt. "Not now" is allowed.
3. **Languages:** status for translation, speech and voices, with progress where the system reports it, retry, and "Continue without". Typing needs only the translation download. Android downloads use Wi-Fi unless the user agrees to mobile data (about 30 MB per translation model).

Setup is complete once step 3 is left by either route. Anything skipped is offered again at the point of use.

### Speak

- Language bar with a swap button. Swapping while listening cancels the recording.
- Empty state on first use, instead of the prototype's sample text.
- "You said" card and result card with Play, Copy and Save. Labels change to Playing…, Copied and Saved. Pressing Play again stops; pressing Saved removes the phrase.
- 88pt mic button in the source language's color.

**Listening:** live words, live translation, sound bars driven by the real microphone level, and a stop button. Live translation runs at most every 400 ms, and older results never replace newer ones. Listening ends on stop, after 2 seconds of silence following speech, or after 60 seconds. With no speech for 8 seconds it ends with "We didn't hear anything". These times are exact on iOS. On Android they are upper limits: the system recognizer may end sooner, and that ending is accepted as final, with no restarting or stitching of sessions. The final text is then translated once more, recorded in Recent, and played if auto-play is on.

### Type

- Text box with a 500-character limit, character count and Clear.
- The four sample phrases per direction from the prototype, as chips. Tapping one fills the box, as in the prototype.
- Translate button, disabled when the box is empty. Editing clears the old result.
- Result card with Play, Copy and Save. Swapping moves the result into the box, if there is one.

### Face to face

- Split screen. The top half is Spanish and rotated 180°; the bottom half is English. Each half is labeled in its own language regardless of interface language.
- Each side has its own talk button. Tapping it listens in that language, shows the text on that side and the translation on the other, then plays it if auto-play is on.
- Only one side listens at a time. Tapping the active side stops it and translates; tapping the other side cancels and switches.
- Shows the latest exchange only. Each exchange is also recorded in Recent.
- The screen stays awake here and while listening.

### Phrases (Saved tab)

- Saved and Recent chips, both newest first. Recent keeps 50 (the prototype kept 5).
- Search across both languages, ignoring case and accents.
- Tapping a phrase opens it in Type, in the current direction, with its stored translation showing.
- Swipe to delete with Undo, plus an accessible delete action. "Clear history" on Recent asks for confirmation.
- A phrase is the same as another when both its English and Spanish match after trimming and ignoring case. Repeating one moves it to the top of Recent.

### Settings

- **Spanish voice:** Mexico (default, as in the prototype), United States, Spain. All three are always listed, and any the phone lacks are marked "Not on this phone". If the chosen or default voice is missing, use the first installed one in that order. Setup shows no warning for this; Settings shows which voice is in use. This changes playback only. English uses en-US.
- **Playback:** speak slowly (0.7×, default off); play translation automatically (default on).
- **Save history on this phone** (default on). Turning it off stops new entries and asks whether to delete existing ones.
- **App language:** English or Español. **Theme:** system (default), light, dark.
- **Languages:** status, download and retry.
- **About:** version, privacy summary, open-source licenses, and Google attribution on Android.

Spanish speech is recognized as es-MX when available, otherwise es-US, then es-ES.

## Look

Keep the prototype's design: blue always means English and rust always means Spanish.

| Token | Light |
|---|---|
| English / Spanish | `#1F4FD1` / `#A8430E` |
| Text / secondary text | `#14202B` / `#55606E` |
| Background | iOS `#F2F3F6`, Android `#F7F8FC` |
| Neutral button / Android border | `#E6E9EF` / `#C9D0DC` |
| Face to face halves | Spanish `#FBEDE4`, English `#E7EDFB` |

- Card radius is 22 on iOS and 16 on Android. iOS uses soft shadows; Android uses borders and a pill behind the active tab.
- System fonts: San Francisco and Roboto. No bundled fonts.
- The dark palette is the builder's to define, keeping the blue and rust meanings and WCAG AA contrast.
- Motion is brief and purposeful: card entrance, mic to stop, swap rotation, sound bars. It respects reduced motion.
- Skeletons appear only where there is a real wait, such as translating. Lists read from local storage don't need them.
- Portrait on phones. On tablets, content is centered with a 600pt maximum width.

## Accessibility

Labels and states on every control, 44pt (iOS) and 48dp (Android) touch targets, and text scaling without clipping. New translations are announced to screen readers, except when auto-play will speak them. Meaning never depends on color alone.

## Errors

Every failure has a plain message in the interface language and a next step.

| Situation | What the user gets |
|---|---|
| Microphone denied | Explanation, Open Settings, Use typing instead |
| Language not downloaded | Download button; if offline, says internet is needed once |
| Download failed or low storage | Reason if known, and Retry |
| No speech heard | Message, and the mic is ready again |
| Interrupted (call, app in background) | Listening stops; words heard so far are kept and translated on return |
| Translation failed | Source text kept, and Retry |
| No voice available | Text still shown; Play explains what is missing and how to add a voice |

## Architecture

```
src/
  api/          typed wrappers over the native modules (no network API exists)
  services/     translation session, phrases, language downloads
  store/        Zustand stores: settings, phrases, conversation
  navigation/   screens/   components/   hooks/
  theme/        localization/   constants/   utils/   assets/
```

- **Native modules** (Swift and Kotlin Turbo Modules): `Speech`, `Translator`, `Playback`. Each exposes availability, actions, events and a shared set of error codes. Screens never call them directly.
- **One conversation controller** owns the flow `idle → listening → translating → result | error`, used by both Speak and Face to face. It guarantees that recording and playback never overlap and that late results from a cancelled run are ignored.
- **Storage:** `react-native-mmkv`, with a schema version. Holds settings, saved phrases, recent phrases and setup status. Nothing else is persisted, and audio is never stored.
- **Main libraries:** React Native 0.89, React Navigation 7, Zustand, Reanimated, `react-native-svg`, `react-native-permissions`, i18next, `react-native-localize`, and `@react-native-clipboard/clipboard`. The builder confirms that they work together before building on them.

## Privacy

The app doesn't send speech or text to a server. ML Kit may send Google technical usage data, so public wording must say "your words stay on your phone", not "no data is collected". Check Google's current disclosure when completing the store privacy forms.

## Build order

1. **Prove the risky parts first:** on both platforms, a bare app that downloads a language, recognizes speech, translates and plays it in airplane mode. Apple's Translation framework compiles for the simulator, but whether it runs there is unknown. Simulator and emulator support for on-device speech is unconfirmed, so this proof needs the real phones listed under Testing. If the proof fails on a platform, or there is no phone to run it on, stop and return to the owner.
2. Foundation: theme, localization, storage, navigation.
3. Type and Phrases.
4. Speak and Listening.
5. Face to face.
6. Settings and Setup.
7. Accessibility, performance, release builds and instructions.

## Testing and done

- Unit tests for the conversation controller, phrase rules, storage and error mapping. Component tests for each screen against fake native modules.
- Manual checks on the iOS simulator and an Android emulator, in both themes, both interface languages and large text.
- **Real phones are required** for microphone quality, on-device speech, offline use and memory. This needs the owner's iPhone XR (iOS 18.7) and one Android phone from the owner, available from build step 1. Android 13+ is preferred, because the in-app speech download can't be tested on Android 12. Anything not tested on a real phone is reported as untested.
- Done means the goals above are met, tests pass, a release APK and AAB build, and an iOS archive builds.
- The README covers setup, running, testing, APK/AAB and archive/IPA steps.

## Needed from the owner before release

- Final app identifier. Development uses `com.vozpuente.app`.
- Apple Developer account for a signed IPA, and an Android signing key.
- App icon approval (the builder drafts one from the prototype's style) and a hosted privacy policy.
- Confirmation of the Google attribution reading.

## Left to the builder

Dark palette, icon drawing, exact wording in both languages, animation timings, file-level structure, and test tooling details. A fluent Spanish speaker should review the Spanish interface text before release.
