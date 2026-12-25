# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

VozPuente is an offline English–Spanish translator for iOS 18+ and Android 12+, in React Native CLI (not Expo) and TypeScript. The design is `docs/superpowers/specs/2026-12-25-vozpuente-app-design.md`, and the look follows `docs/reference/vozpuente-prototype.dc.html`.

## Commands

- `npm test`, `npm run typecheck`, `npm run lint`: all three must pass.
- One test file: `npx jest __tests__/screens/SettingsScreen.test.tsx`. One test: `npx jest -t "part of its name"`.
- `npm run licenses`: regenerates `src/assets/licenses.json`. A test fails after a dependency change until this is run.
- `npm start`, then `npm run ios` or `npm run android`.
- `cd ios && LANG=en_US.UTF-8 pod install`: fails without the UTF-8 locale.
- Android builds need `ANDROID_HOME` and JDK 17 in `JAVA_HOME`. `./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a` is the quick release build.
- Release, signing, archive and IPA steps are in `README.md`.

## Architecture

Layers, each using only those below it:

1. `src/screens`, `src/components`, `src/hooks`: UI. `useConversation` binds a screen to a controller, and `useConversationProblem` turns an error code into a message and the action that fixes it.
2. `src/services`: logic without UI.
   - `conversation.ts` owns the flow idle → listening → translating → result or error, used by both Speak and Face to face. It guarantees that recording and playback never overlap, and ignores late results from cancelled runs.
   - `languages.ts` tracks what is ready (permission, translation, speech, voices) and runs downloads.
   - `appServices.tsx` provides both through React context (`useServices`, `useReadiness`).
3. `src/api`: typed wrappers over three Turbo Modules (`VozSpeech`, `VozTranslator`, `VozPlayback`), specified in `src/api/specs`. Native failures become `AppError` codes from `errors.ts`.
4. Native code: `ios/VozPuente/Native` (Swift engines with thin `.mm` modules) and `android/app/src/main/java/com/vozpuente/app/voice` (Kotlin). After changing a spec, update both platforms.

State lives in the Zustand stores in `src/store`, saved to MMKV with a schema version. Damaged or unknown stored values fall back to defaults.

`RootNavigator` shows only Login until there is a session, then only Setup until `setupDone` is saved.

Login uses HandyTrack's existing API on Azure, through `/api/auth/login` and `/api/auth/me`. That is a live production server: never test against it with real or guessed credentials. `src/store/session.ts` owns the session, and the token is kept in the Keychain or Keystore. Only the server's refusal ends a session, so the app keeps working offline. `ALLOWED_EMAILS` in `src/constants/auth.ts` limits who gets in; this is enforced in the app, not by the server.

## Rules that are easy to break

- Blue always means English and rust always means Spanish.
- Every string is in both `src/localization/en.ts` and `es.ts`. Tests check matching keys and placeholders. Spanish uses *usted*. iOS permission text is separate, in `ios/VozPuente/InfoPlist.xcstrings`.
- Google attribution appears on Android only, because iOS uses Apple's translator. The owner removed Settings' About section on 2026-12-25, so Google's required disclaimer and the Licenses screen currently have no entry point. Both need one before a store release.
- Say "your words stay on your phone", never "no data is collected": ML Kit may send Google technical usage data.
- Mobile data is used for a download only after the person agrees.
- Never commit `android/keystore.properties` or any key.

## Testing

Tests use the in-memory fakes in `src/api/fakes.ts` through `testing/render.tsx` (`renderScreen`, `renderApp`, `createFakeServices`). In Testing Library 14, `render` and `fireEvent` are async, so await them. Speech and translation themselves can only be checked on real phones: Apple's translator doesn't run in the iOS simulator.
