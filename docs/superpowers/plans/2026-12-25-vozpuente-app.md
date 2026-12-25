# VozPuente Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a private, offline English ↔ Spanish voice translator for iOS and Android with React Native CLI.

**Architecture:** Three small Turbo Modules (`Speech`, `Translator`, `Playback`) wrap each platform's on-device engines behind one typed contract. A single conversation controller owns listening, translating and playing. Screens read Zustand stores and call services, never native modules.

**Tech Stack:** React Native 0.89.1, TypeScript, Swift, Kotlin, React Navigation 7, Zustand 5, MMKV 4, Reanimated 4, i18next, Jest 29, React Native Testing Library 14.

**Spec:** `docs/superpowers/specs/2026-12-25-vozpuente-app-design.md`. Layout, icons and sample phrases: `docs/reference/vozpuente-prototype.dc.html`. Where they differ, the spec wins.

## Global Constraints

- React Native CLI, not Expo. TypeScript strict mode.
- Minimum iOS 18.0; Android `minSdk` 31.
- App identifier `com.vozpuente.app`; display name `VozPuente`.
- iOS translation: Apple Translation. Android translation: `com.google.mlkit:translate:17.0.3`.
- Never fall back to online speech recognition or to network voices.
- No accounts, sync, backend, push, analytics or ads. Audio is never stored.
- Blue means English and rust means Spanish, everywhere.
- Every user-facing string exists in English and Spanish. No hardcoded text in screens.
- Touch targets: 44pt on iOS, 48dp on Android. Text contrast meets WCAG AA.
- Portrait on phones; content at most 600pt wide on tablets.
- Android shows Google's attribution graphic beside every translation result; the Type button reads "Translate with Google" there.
- Work on branch `feat/vozpuente-app`. Commit at the end of each task. Don't push without the owner's request.

## Review Focus

1. Tapping the mic twice quickly: one session starts, with no crash and no stuck "listening" state. (Task 6)
2. Tapping the mic while a translation is playing: playback stops first, so the app doesn't transcribe its own voice. (Task 6)
3. Stored data is damaged or from an unknown version: the app opens with defaults instead of crashing. (Task 5)
4. Swapping languages or editing text while a typed translation is pending: the late result is dropped. (Task 8)
5. Microphone permission is granted or revoked in system settings while the app is in the background: returning to the app shows the right state without a restart. (Task 7)

## File Map

```
src/
  api/types.ts, errors.ts, speech.ts, translator.ts, playback.ts, fakes.ts
  api/specs/NativeSpeech.ts, NativeTranslator.ts, NativePlayback.ts   (codegen)
  services/conversation.ts, languages.ts, voices.ts, typedTranslation.ts, appServices.ts
  store/storage.ts, settings.ts, phrases.ts
  theme/tokens.ts, ThemeProvider.tsx        localization/index.ts, en.ts, es.ts
  constants/limits.ts, samples.ts           utils/text.ts, contrast.ts
  components/   hooks/   navigation/   screens/
ios/VozPuente/Native/       {Speech,Translator,Playback}{.swift,Module.mm}
android/app/src/main/java/com/vozpuente/app/native/   {Speech,Translator,Playback}Module.kt, NativePackage.kt
__tests__/   mirrors src/
```

---

### Task 1: Project scaffold

**Files:** Create the React Native project at the repository root; keep the existing `README.md`, `CLAUDE.md` and `docs/`.

**Interfaces:**
- Produces: scripts `npm test`, `npm run lint`, `npm run typecheck`, `npm run ios`, `npm run android`.

- [ ] **Step 1:** Create the branch: `git switch -c feat/vozpuente-app`. Commit the existing `CLAUDE.md` and `docs/`.
- [ ] **Step 2:** Generate into a temporary folder with `npx @react-native-community/cli@21.1.2 init VozPuente --version 0.89.1 --package-name com.vozpuente.app --skip-git-init --skip-install`, then copy everything except its `README.md` into the repo root.
- [ ] **Step 3:** Set the iOS deployment target to 18.0 (Podfile and project), the iOS bundle identifier to `com.vozpuente.app`, `minSdkVersion = 31`, and portrait on phones.
- [ ] **Step 4:** Install the libraries named in the spec, plus the peers `react-native-worklets`, `react-native-nitro-modules`, `react-native-screens` and `react-native-safe-area-context`. Add `@testing-library/react-native` and its `test-renderer` peer as dev dependencies.
- [ ] **Step 5:** Replace the template screen with a "VozPuente" title and a render test asserting `getByText('VozPuente')`.
- [ ] **Step 6:** Verify `npm test`, `npm run lint` and `npm run typecheck` pass. Then build and launch on an iOS simulator and the `Pixel_5_API_36` emulator. Use `ANDROID_HOME=$HOME/Library/Android/sdk`, `LANG=en_US.UTF-8` (CocoaPods needs it) and Java 17. Expected: the title appears on both.
- [ ] **Step 7:** If a library doesn't build with RN 0.89.1, stop and report which one before replacing it.
- [ ] **Step 8:** Commit `chore: scaffold React Native app`.

---

### Task 2: Native contract and fakes

**Files:** Create `src/api/*`, `src/api/specs/*`. Modify `package.json` (`codegenConfig`, including the iOS `modulesProvider`). Test `__tests__/api/`.

**Interfaces:**
- Produces, in `types.ts` and `errors.ts`:

```ts
type Lang = 'en' | 'es';
type SpanishVoice = 'es-MX' | 'es-US' | 'es-ES';
type SpeechLocale = 'en-US' | SpanishVoice;
type ResourceStatus =
  | 'installed' | 'downloadable' | 'downloading'
  | 'manual'        // the user must add it in system settings
  | 'unsupported';
type Permission = 'granted' | 'denied' | 'blocked' | 'undetermined';
type ErrorCode =
  | 'mic_denied' | 'speech_unavailable' | 'speech_language_missing'
  | 'translation_language_missing' | 'offline' | 'low_storage' | 'download_failed'
  | 'no_speech' | 'interrupted' | 'translation_failed' | 'voice_missing'
  | 'cancelled' | 'unknown';
class AppError extends Error { constructor(readonly code: ErrorCode, detail?: string) }
function toAppError(e: unknown): AppError; // unknown codes become 'unknown'

type SpeechEvent =
  | { type: 'partial' | 'final'; sessionId: string; text: string }
  | { type: 'level'; sessionId: string; level: number }   // 0..1
  | { type: 'error'; sessionId: string; code: ErrorCode };

interface SpeechApi {
  permission(): Promise<Permission>;          // microphone and speech combined
  requestPermission(): Promise<Permission>;
  status(locale: SpeechLocale): Promise<ResourceStatus>;
  download(locale: SpeechLocale): Promise<void>;
  start(sessionId: string, locale: SpeechLocale): Promise<void>;
  stop(): Promise<void>;                      // a 'final' event follows
  cancel(): Promise<void>;                    // no further events
  setKeepAwake(on: boolean): Promise<void>;
  subscribe(fn: (e: SpeechEvent) => void): () => void;
}
interface TranslatorApi {
  status(): Promise<ResourceStatus>;          // both directions
  download(allowCellular: boolean): Promise<void>;
  translate(text: string, from: Lang, to: Lang): Promise<string>;
}
interface PlaybackApi {
  installedLocales(): Promise<string[]>;      // installed offline voices only
  speak(text: string, locale: string, rate: number): Promise<'finished' | 'stopped'>;
  stop(): Promise<void>;
  openVoiceInstaller(): Promise<boolean>;     // false when the platform has none (iOS)
}
```

- Produces, in `fakes.ts`: `createFakeSpeech()`, `createFakeTranslator()` and `createFakePlayback()`. Each implements its interface and adds `emit(event)`, `calls`, and settable statuses and results.

- [ ] **Step 1:** Write failing tests: `toAppError({code: 'offline'}).code === 'offline'`; `toAppError(new Error('x')).code === 'unknown'`; an event from native reaches subscribers and stops after unsubscribe.
- [ ] **Step 2:** Run `npm test -- api`. Expected: FAIL.
- [ ] **Step 3:** Implement the codegen specs, the wrappers (every rejection passes through `toAppError`) and the fakes.
- [ ] **Step 4:** Run `npm test -- api` and `npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: define native speech, translation and playback contract`.

---

### Task 3: Prove it on both phones (GATE)

**Files:** Create the native files in the File Map and `src/screens/ProofScreen.tsx` (temporary). Modify `Info.plist` and `AndroidManifest.xml`.

**Interfaces:**
- Consumes: the Task 2 specs.
- Produces: working native modules, and `docs/reference/device-proof.md` with the results.

**Needs:** the owner's iPhone XR and an Android phone, connected and unlocked. Neither was reachable when this plan was written.

- [ ] **Step 1:** Build `ProofScreen` with buttons for each API method, a direction toggle, and an on-screen event log.
- [ ] **Step 2: iOS `Speech`.** Use `SFSpeechRecognizer` and `AVAudioEngine`. Set `requiresOnDeviceRecognition = true` and `shouldReportPartialResults = true`. `status` returns `manual` when `supportsOnDeviceRecognition` is false. `level` comes from buffer RMS. Audio session interruptions emit `interrupted`. Add both usage descriptions to `Info.plist`.
- [ ] **Step 3: iOS `Translator`.** Host one hidden SwiftUI view per direction with `.translationTask`. Queue requests, and run them inside the task's action while its session is valid. `status` comes from `LanguageAvailability`; `download` calls `prepareTranslation()`.
- [ ] **Step 4: iOS `Playback`.** Use `AVSpeechSynthesizer` with `AVSpeechUtteranceDefaultSpeechRate * rate`. Switch the audio session between recording and playback so sound uses the loudspeaker.
- [ ] **Step 5: Android `Speech`.** Use `createOnDeviceSpeechRecognizer` on the main thread, with `EXTRA_PARTIAL_RESULTS`. If `isOnDeviceRecognitionAvailable` is false, return `unsupported`. On API 33+, use `checkRecognitionSupport` and `triggerModelDownload`. On API 31–32, where support can't be queried, return `manual` only after `ERROR_LANGUAGE_UNAVAILABLE`. Add the `RecognitionService` `<queries>` entry.
- [ ] **Step 6: Android `Translator`.** Use ML Kit's `RemoteModelManager` for English and Spanish, with `requireWifi()` unless `allowCellular`. Close translators when the module is destroyed.
- [ ] **Step 7: Android `Playback`.** Use `TextToSpeech` with only voices where `isNetworkConnectionRequired` is false and `KEY_FEATURE_NOT_INSTALLED` is absent. `openVoiceInstaller` launches `ACTION_INSTALL_TTS_DATA`.
- [ ] **Step 8:** On each phone, download the languages, turn on airplane mode, force-quit and reopen the app, then in both directions speak → see partial text → translate → hear it.
- [ ] **Step 9:** Record in `device-proof.md`: phone model and OS, pass or fail per step, the installed voices and speech locales, time from final text to translation, whether text spoken before a pause survives, the exact iPhone settings path for adding a speech language, and what works on the simulator and emulator.
- [ ] **Step 10:** Commit `feat: add on-device speech, translation and playback modules`.
- [ ] **GATE:** Show the owner the results. If any airplane-mode step fails, or a phone isn't available, **stop** here for that platform.

---

### Task 4: Theme and localization

**Files:** Create `src/theme/*`, `src/localization/*`, `src/utils/contrast.ts`. Test `__tests__/theme/`, `__tests__/localization/`.

**Interfaces:**
- Produces: `useTheme(): Theme`, `Theme = { colors, radius, spacing, type, isDark }`; `useT()`; `setAppLanguage(lang: Lang)`; `contrastRatio(a: string, b: string): number`.

| Token | Light | Dark |
|---|---|---|
| `enText` / `esText` | `#1F4FD1` / `#A8430E` | `#8FB0FF` / `#F2A477` |
| `enFill` / `esFill` (white text on top) | `#1F4FD1` / `#A8430E` | `#1F4FD1` / `#A8430E` |
| `text` / `textSecondary` | `#14202B` / `#55606E` | `#EEF2F6` / `#A9B4C0` |
| `background` | iOS `#F2F3F6`, Android `#F7F8FC` | `#0F161D` |
| `card` / `neutral` / `border` | `#FFFFFF` / `#E6E9EF` / `#C9D0DC` | `#1A242E` / `#2A3642` / `#35424F` |
| `strong` / `onStrong` | `#14202B` / `#FFFFFF` | `#EEF2F6` / `#14202B` |
| `halfEn` / `halfEs` | `#E7EDFB` / `#FBEDE4` | `#1A2540` / `#2E2019` |

Radius: card 22 iOS, 16 Android. Other radii, sizes and spacing come from the prototype.

- [ ] **Step 1:** Write failing tests. For both themes, assert `contrastRatio >= 4.5` for: `text`, `textSecondary`, `enText` and `esText` on `background` and `card`; `text` on `neutral`; `onStrong` on `strong`; white on `enFill` and `esFill`; `text` and the matching accent on each half. Also assert that `en.ts` and `es.ts` have identical keys and no empty values, and that every `ErrorCode` has a message and an action label in both.
- [ ] **Step 2:** Run `npm test -- theme localization`. Expected: FAIL.
- [ ] **Step 3:** Implement. If a color fails contrast, adjust the dark value; report any light value that fails instead of changing it. `Theme` follows the system unless settings override it.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Commit `feat: add theme and localization`.

---

### Task 5: Storage, settings and phrases

**Files:** Create `src/store/*`, `src/utils/text.ts`, `src/constants/*`. Test `__tests__/store/`, `__tests__/utils/`.

**Interfaces:**
- Produces:

```ts
interface Settings {
  appLanguage: Lang; theme: 'system' | 'light' | 'dark';
  spanishVoice: SpanishVoice;   // default 'es-MX'
  slow: boolean;                // default false
  autoPlay: boolean;            // default true
  keepHistory: boolean;         // default true
  from: Lang; setupDone: boolean; // default false
}
interface Phrase { id: string; en: string; es: string; createdAt: number }
useSettings: store of Settings & { update(p: Partial<Settings>): void }
usePhrases: store of {
  saved: Phrase[]; recent: Phrase[];
  toggleSaved(en: string, es: string): void; isSaved(en: string, es: string): boolean;
  recordRecent(en: string, es: string): void;
  remove(list: 'saved' | 'recent', id: string): Phrase | undefined;
  restore(list: 'saved' | 'recent', phrase: Phrase): void;  // undo; keeps createdAt order
  clearRecent(): void;
}
samePhrase(a, b): boolean;  matchesSearch(p: Phrase, query: string): boolean;
LIMITS = { typeMax: 500, recentMax: 50, silenceMs: 2000, noSpeechMs: 8000,
           maxListenMs: 60000, liveTranslateMs: 400 }
SAMPLES: Record<Lang, string[]>   // four each, copied from SPOKEN in the prototype
```

- [ ] **Step 1:** Write failing tests:
  - `recordRecent` keeps 50, newest first; repeating a phrase with different case or outer spaces moves it to the top without duplicating it.
  - `recordRecent` does nothing when `keepHistory` is false.
  - `matchesSearch` finds "¿Dónde está?" for `donde`, and matches in either language.
  - `remove` then `restore` returns the phrase to its old position.
  - State survives re-creating the stores from the same storage.
  - Review Focus 3: invalid JSON, or schema version 999, loads defaults without throwing.
- [ ] **Step 2:** Run `npm test -- store utils`. Expected: FAIL.
- [ ] **Step 3:** Implement on MMKV with `schemaVersion: 1`. Accent folding uses `normalize('NFD')`; confirm Hermes supports it on a device build.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Commit `feat: add settings and phrase storage`.

---

### Task 6: Conversation controller

**Files:** Create `src/services/conversation.ts`, `src/services/voices.ts`. Test `__tests__/services/conversation.test.ts`, `voices.test.ts`.

**Interfaces:**
- Consumes: Task 2 interfaces; `Settings`, `recordRecent` and `LIMITS` from Task 5.
- Produces:

```ts
type Phase = 'idle' | 'listening' | 'translating' | 'result' | 'error';
interface ConversationState {
  phase: Phase; from: Lang; source: string; target: string;
  level: number; playing: boolean; error?: ErrorCode;
}
interface Conversation {
  getState(): ConversationState; subscribe(fn: () => void): () => void;
  start(from: Lang): Promise<void>; stop(): Promise<void>; cancel(): Promise<void>;
  retry(): Promise<void>; togglePlay(): Promise<void>;
  onBackground(): void; onForeground(): void; dispose(): void;
}
createConversation(deps: {
  speech: SpeechApi; translator: TranslatorApi; playback: PlaybackApi;
  settings: () => Settings; recordRecent: (en: string, es: string) => void;
}): Conversation
pickVoice(installed: string[], lang: Lang, preferred: SpanishVoice): string | null
pickSpeechLocale(speech: SpeechApi, lang: Lang): Promise<SpeechLocale>
```

`pickVoice` for Spanish tries the preferred voice, then es-MX, es-US, es-ES, then any other `es-*`. For English it tries en-US, then any `en-*`. `pickSpeechLocale` tries es-MX, es-US, es-ES and picks the first installed, or else the first that can be obtained.

- [ ] **Step 1:** Write failing tests with the fakes and Jest fake timers:
  - Partials update `source`; live translation runs at most once per 400 ms; an older translation that resolves late never replaces a newer one.
  - No new partial for 2000 ms after speech calls `speech.stop()`. No partial at all for 8000 ms gives `error: 'no_speech'`. 60000 ms always stops.
  - An early `final` from the recognizer is accepted as the end.
  - A final result is translated once more, recorded once in (en, es) order whichever way it was spoken, and auto-played only when `autoPlay` is on. Rate is 0.7 when `slow`, else 1.
  - After `cancel()`, later events and translations with the old `sessionId` change nothing and record nothing.
  - `interrupted`, or `onBackground()` while listening, keeps the words so far; `onForeground()` translates them. With no words, the phase returns to `idle`.
  - A translation failure keeps `source` and sets `translation_failed`; `retry()` translates it again without recording audio.
  - No installed voice: phase is `result`, and `togglePlay()` sets `voice_missing` while keeping the text.
  - Review Focus 1: two `start('en')` calls in the same tick cause one `speech.start`.
  - Review Focus 2: `start` while `playing` resolves `playback.stop()` before calling `speech.start`.
- [ ] **Step 2:** Run `npm test -- services`. Expected: FAIL.
- [ ] **Step 3:** Implement as a plain state machine with no React imports. Give each run a new `sessionId` and compare it after every `await`.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Commit `feat: add conversation controller`.

---

### Task 7: Language readiness, components and navigation

**Files:** Create `src/services/languages.ts`, `src/services/appServices.ts`, `src/hooks/*`, `src/components/*`, `src/navigation/*`. Test `__tests__/services/languages.test.ts`, `__tests__/components/`.

**Interfaces:**
- Produces:

```ts
interface Readiness {
  permission: Permission; translation: ResourceStatus;
  speech: Record<Lang, ResourceStatus>; voice: Record<Lang, string | null>;
}
useReadiness(): { readiness: Readiness; error?: ErrorCode; refresh(): Promise<void>;
  downloadTranslation(allowCellular: boolean): Promise<void>; downloadSpeech(lang: Lang): Promise<void> }
AppServicesProvider / useServices(): { speech; translator; playback; createConversation() }
useConversation(): ConversationState & Conversation actions   // disposed on unmount
```

- Components: `Screen`, `Header`, `LanguageBar`, `Card`, `Button` (`primary | neutral | wide`), `MicButton`, `LevelBars`, `ResultCard` (Play, Copy, Save, attribution), `Chip`, `SettingRow`, `EmptyState`, `ErrorNotice`, `Skeleton`, `Attribution` (renders nothing on iOS).
- Routes: `Setup`, `Tabs` (`Speak`, `Type`, `FaceToFace`, `Saved`), `Settings`. `Setup` shows only while `setupDone` is false. `Type` accepts `{ phrase?: { en: string; es: string } }`.

- [ ] **Step 1:** Write failing tests:
  - Review Focus 5: when the app returns to the foreground, `refresh()` runs, and a permission changed from `granted` to `blocked` shows up in `readiness`.
  - A failed download sets its error code, and the status is retryable.
  - `ResultCard` calls its handlers, shows "Copied" for 2 seconds, and toggles Save/Saved.
  - `Attribution` renders on Android and not on iOS.
  - `ErrorNotice` shows the right message and action for every `ErrorCode` that reaches the UI (all except `cancelled`).
  - Every interactive component has a role, a label and the minimum touch size.
  - A new result is announced to screen readers when `autoPlay` is off, and not when it is on.
  - `Screen` limits its content to 600pt on an 800pt-wide window.
- [ ] **Step 2:** Run `npm test -- languages components`. Expected: FAIL.
- [ ] **Step 3:** Implement, using the prototype's SVG paths for icons. Use Google's official attribution artwork unmodified; if it can't be obtained, stop and tell the owner rather than redrawing it.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Check the tabs and Settings button in both themes on a simulator and an emulator. Commit `feat: add navigation, shared components and language readiness`.

---

### Task 8: Type and Phrases screens

**Files:** Create `src/screens/TypeScreen.tsx`, `src/screens/PhrasesScreen.tsx`, `src/services/typedTranslation.ts`. Test the matching files.

**Interfaces:**
- Produces: `useTypedTranslation(): { draft; result; status: 'idle' | 'translating' | 'done' | 'error'; error?; setDraft(s); translate(); clear(); swap(); open(phrase) }`.

- [ ] **Step 1:** Write failing Type tests: input stops at 500 characters and the count updates; Translate is disabled for empty or whitespace-only text; tapping a sample fills the box without translating; editing clears the result; success records to Recent and auto-plays; swapping moves the result into the box; opening a phrase shows its stored translation without calling the translator; a missing language shows the download action. Review Focus 4: swapping or editing before a translation resolves leaves `result` empty and records nothing.
- [ ] **Step 2:** Write failing Phrases tests: the Saved and Recent chips switch lists; search filters; tapping opens Type with that phrase; delete then Undo restores it; Clear history asks first and leaves Saved untouched; Android rows show the attribution graphic; each list has its own empty message, and so does a search with no matches.
- [ ] **Step 3:** Run both. Expected: FAIL. Implement. Phrases uses `FlatList` with memoized rows.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Check on a phone that the keyboard doesn't cover Translate. Commit `feat: add Type and Phrases screens`.

---

### Task 9: Speak screen

**Files:** Create `src/screens/SpeakScreen.tsx`. Test `__tests__/screens/SpeakScreen.test.tsx`.

- [ ] **Step 1:** Write failing tests: the first-use empty state shows no sample translation; tapping the mic shows Listening with live text; the stop button ends it; swapping while listening cancels; undetermined permission asks first; blocked permission shows Open Settings and Use typing instead; `manual` status shows the settings steps from `device-proof.md`; `unsupported` points to Type.
- [ ] **Step 2:** Run. Expected: FAIL. Implement with `useConversation`. Drive `LevelBars` through a Reanimated shared value so level events don't re-render the screen. Call `speech.setKeepAwake(true)` while listening and `false` afterwards.
- [ ] **Step 3:** Run. Expected: PASS. Test both directions on both phones. Commit `feat: add Speak screen`.

---

### Task 10: Face to face screen

**Files:** Create `src/screens/FaceToFaceScreen.tsx`. Test `__tests__/screens/FaceToFaceScreen.test.tsx`.

- [ ] **Step 1:** Write failing tests: the top half is always Spanish text and labels, whatever the app language; tapping a side starts that language; tapping the active side stops and translates; tapping the other side cancels and starts the other language; each result puts source and translation on the correct halves and is recorded; long text at the largest font size scrolls within its half.
- [ ] **Step 2:** Run. Expected: FAIL. Implement; errors appear in the half of the person who spoke, in that person's language. Call `speech.setKeepAwake(true)` on focus and `false` on blur.
- [ ] **Step 3:** Run. Expected: PASS. On both phones, hold a six-turn conversation with two people. Commit `feat: add Face to face screen`.

---

### Task 11: Settings and Setup

**Files:** Create `src/screens/SettingsScreen.tsx`, `src/screens/SetupScreen.tsx`, `src/screens/LicensesScreen.tsx`. Delete `ProofScreen`. Test the matching files.

- [ ] **Step 1:** Write failing Settings tests: every control changes and persists its value; a voice that isn't installed reads "Not on this phone" and the row in use is named; turning history off asks about deleting existing entries, and both answers work; the interface switches language at once; the Languages section shows each status with download or retry; About shows Google's disclaimer on Android only.
- [ ] **Step 2:** Write failing Setup tests: the phone's language is preselected; choosing Español sets the interface and `from` to `es`; "Not now" on the microphone continues; "Continue without" finishes setup; mobile data on Android needs explicit consent; quitting midway shows Setup again.
- [ ] **Step 3:** Run. Expected: FAIL. Implement. Generate the license list from `package.json` dependencies, plus the ML Kit notices on Android.
- [ ] **Step 4:** Run. Expected: PASS. Complete Setup from a fresh install on both phones. Commit `feat: add Settings and first-run Setup`.

---

### Task 12: Release readiness

**Files:** Create the app icons, launch screens and `ios/VozPuente/PrivacyInfo.xcprivacy` entries. Modify `README.md`, `CLAUDE.md`, and the Android signing and shrinker config. Create `docs/release-checklist.md`.

- [ ] **Step 1:** Draw the app icon in the prototype's style and show the owner before finalizing.
- [ ] **Step 2:** Read signing values from an untracked `keystore.properties`; release builds without it use the debug key and say so. Never commit keys.
- [ ] **Step 3:** On both phones, go through every screen with VoiceOver or TalkBack, the largest text size, reduced motion, both themes and both languages. Fix what fails.
- [ ] **Step 4:** On both phones, repeat 30 translations and compare memory at the start and end using Xcode Instruments and `adb shell dumpsys meminfo com.vozpuente.app`. Investigate steady growth. Check with the React profiler that listening doesn't re-render the whole screen.
- [ ] **Step 5:** Trigger every row of the spec's error table on a phone and record the results in `docs/release-checklist.md`, including anything not tested.
- [ ] **Step 6:** Build `./gradlew assembleRelease bundleRelease` and `xcodebuild archive`. Expected: an APK, an AAB and an archive. Install the release APK and a release iOS build, and repeat the airplane-mode test.
- [ ] **Step 7:** Write the README: setup, running, testing, APK/AAB and archive/IPA steps. Update `CLAUDE.md` with the real commands (including a single test) and the architecture.
- [ ] **Step 8:** List the owner's remaining items in the checklist: final app identifier, Google attribution confirmation, signing accounts, privacy policy, store privacy forms, Spanish wording review.
- [ ] **Step 9:** Run `npm test`, `npm run lint` and `npm run typecheck`. Expected: PASS. Commit `chore: prepare release builds and documentation`.
