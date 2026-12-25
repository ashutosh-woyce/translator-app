# VozPuente

A private, offline translator between English and Spanish for iPhone and Android. Speak, type, or put the phone between two people. After the languages are downloaded once, everything works without internet. Logging in needs internet once.

There is no registration. The login uses HandyTrack's existing API on Azure, and [src/constants/auth.ts](src/constants/auth.ts) holds its address and the accounts that may use this app.

| | iOS | Android |
|---|---|---|
| Minimum version | iOS 18 | Android 12 (API 31) |
| Translation | Apple Translation | Google ML Kit |
| Speech recognition | `SFSpeechRecognizer`, on the device only | On-device `SpeechRecognizer` |
| Voices | `AVSpeechSynthesizer` | `TextToSpeech`, offline voices only |

Built with React Native 0.89 (CLI, New Architecture) and TypeScript. What has and hasn't been tested is in [docs/release-checklist.md](docs/release-checklist.md).

## Set up

You need Node 22.11 or later, JDK 17, Xcode with CocoaPods, and Android Studio with SDK 37, build tools 37.0.0 and NDK 28.2.13676358.

```bash
npm install
```

```bash
cd ios && LANG=en_US.UTF-8 pod install
```

For Android, point the shell at the SDK and JDK (Homebrew paths shown):

```bash
export ANDROID_HOME=$HOME/Library/Android/sdk JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
```

## Run

```bash
npm start
```

Then, in a second terminal:

```bash
npm run ios
```

```bash
npm run android
```

**Translation needs a real iPhone.** Apple's translator doesn't work in the iOS simulator, so there it shows "Not available on this phone". To run on an iPhone, open `ios/VozPuente.xcworkspace` in Xcode, choose your team under Signing & Capabilities, and press Run. The Android emulator can translate, but only a real phone gives meaningful microphone results.

## Test

```bash
npm test
```

```bash
npm run typecheck
```

```bash
npm run lint
```

One file, or one test by name:

```bash
npx jest __tests__/screens/SettingsScreen.test.tsx
```

```bash
npx jest -t "mobile data is used only after a clear yes"
```

After adding, removing or updating a dependency, refresh the in-app license list. A test fails until you do:

```bash
npm run licenses
```

## Release builds

The version is stated in `package.json`, `src/constants/version.ts`, `versionName` in `android/app/build.gradle` and `MARKETING_VERSION` in the Xcode project. A test keeps them equal. Raise `versionCode` (Android) and `CURRENT_PROJECT_VERSION` (iOS) for every store upload.

### Android signing

Create an upload key once. **Back it up, and never commit it.**

```bash
keytool -genkeypair -v -keystore android/vozpuente-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Then create `android/keystore.properties`. Git ignores this file and all `.jks` files.

```properties
storeFile=vozpuente-upload.jks
storePassword=...
keyAlias=upload
keyPassword=...
```

`storeFile` is relative to `android/`. Without this file, release builds print a warning and use the debug key. They install for testing, but Google Play rejects them.

### Android APK and AAB

```bash
cd android && ./gradlew assembleRelease
```

```bash
cd android && ./gradlew bundleRelease
```

- APK, for installing directly: `android/app/build/outputs/apk/release/app-release.apk`
- AAB, for Google Play: `android/app/build/outputs/bundle/release/app-release.aab`

For a quicker, smaller APK for current phones, add `-PreactNativeArchitectures=arm64-v8a`.

### iOS archive and IPA

Replace `YOUR_TEAM_ID` with your Apple team ID.

```bash
xcodebuild -workspace ios/VozPuente.xcworkspace -scheme VozPuente -configuration Release -destination generic/platform=iOS -archivePath ios/build/VozPuente.xcarchive -allowProvisioningUpdates DEVELOPMENT_TEAM=YOUR_TEAM_ID CODE_SIGN_STYLE=Automatic archive
```

To make an IPA, create `ios/build/ExportOptions.plist`. Use `app-store-connect` for the App Store and TestFlight, or `debugging` for your registered devices:

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>app-store-connect</string>
  <key>teamID</key>
  <string>YOUR_TEAM_ID</string>
</dict>
</plist>
```

```bash
xcodebuild -exportArchive -archivePath ios/build/VozPuente.xcarchive -exportOptionsPlist ios/build/ExportOptions.plist -exportPath ios/build/ipa -allowProvisioningUpdates
```

You can also open the archive in Xcode's Organizer and choose Distribute App.

## Privacy

Speech, text and history stay on the phone. The internet is used only to download languages, to log in, and to check the session when the app opens. The email and password go to the login API over HTTPS; the password is never stored. On Android, Google's ML Kit may send Google technical usage information, so the store privacy forms must not say that no data is collected.
