# Device proof (Task 3 gate)

Status: **iPhone passed (reported by the owner, no log seen). Android phone still to be tested.** Last updated 2026-12-25.

## Confirmed without a phone

| Check | iOS 27.2 simulator | Android 16 emulator (API 36), release build |
|---|---|---|
| App and native modules load | Yes | Yes |
| Microphone permission state | `undetermined` read correctly | `undetermined` read correctly |
| Installed voices | es-MX, es-ES and several English | en-US only |
| Speech languages | Not seen to return a result | en-US installed; es-US and es-ES downloadable; **es-MX not offered** |
| Speech download | Not available on this API | es-US downloaded through Android's own prompt |
| Listening | Not tested | Starts, and reports `no_speech` in silence. No real speech was tried. |
| Translation download | **Not supported by Apple in the simulator** | Worked, about 11 s |
| Translation in airplane mode, both directions | Not possible | **Worked, 108–171 ms** |
| Playback in airplane mode | Not tested | English worked. Spanish reported `voice_missing`, because no Spanish voice is installed. |

## Phone results

| Step | iPhone XR, iOS 18.7.12 | Android phone |
|---|---|---|
| Release build installed and launched | Yes | Not connected |
| Speech languages offered | Not reported | |
| Installed voices | Not reported | |
| Translation download | Worked (implied by the airplane-mode result) | |
| Airplane mode: English speech → Spanish translation → heard | **Passed**, owner's report | |
| Airplane mode: Spanish speech → English translation → heard | **Passed**, owner's report | |
| Words before a short pause are kept | Not reported | |
| Settings path for adding a speech language | Not reported | |
