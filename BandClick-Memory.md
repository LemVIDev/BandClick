# BandClick project memory

## Start a new chat
Attach this file alone and describe the change you want. The project context and development instructions are included below.

## Instructions for the next chat
Continue developing BandClick using the latest source at https://github.com/LemVIDev/BandClick. Before editing, check current main, the live web app and the latest releases including prereleases. Read the current [project memory](https://github.com/LemVIDev/BandClick/blob/main/BandClick-Memory.md) and [AGENTS.md](https://github.com/LemVIDev/BandClick/blob/main/AGENTS.md). Prefer the latest repository guidance if this copy is older. Preserve existing features, visual design, saved songs and Android signing compatibility. Update this memory file after every release, including the maintenance instructions below if they change. If repository access is unavailable, say what could not be verified.

## Product
BandClick helps bands rehearse and perform with synchronized clicks, song sections and spoken cues on their own phones. The web app is https://bandclick-rwdl.onrender.com/. Android adds local hotspot sessions, native background playback and offline assets. A browser may suspend playback when locked. BandClick does not mix live instruments.

## Current baseline
RC13 web and Android source (2.0.0-rc13, versionCode 16) refreshes Community profiles and adds password visibility, confirmation and validation. Published v2.0.0-rc13 from 12898ed via owner-approved run 52913234468. The public APK and checksum match android-downloads commit 51a0960. Both certificates, startup and offline screenshot import verified. Physical upgrade test pending. No account deletion or codebase refactor in this release.
RC12 web and Android source (2.0.0-rc12, versionCode 15) adds centered confirmations, named song creation, editor shortcuts, pitch-preserving speech, Community average ratings and optional Android Wi-Fi name lookup. Report UI removed. See community/operations.md before enabling username registration. Personal songs remain local. No recovery codes. Published v2.0.0-rc12 from 26fc21c via owner-approved run 52908857546. Signed APK and checksum on android-downloads at ab39cee. Both certificates, public binary, startup and offline OCR verified. Physical phone checks pending.
RC11 (2.0.0-rc11, versionCode 14) adds the part picker, automatic numbering in the editor and screenshot review, and connected count cues through eighth. Calm male uses the existing Calm female phrase for Refrain. Signed and published at android-downloads commit 75e5e1a, signing run 52780904874. Both update certificates verified. Public APK matched byte for byte.
RC10 web and Android source (2.0.0-rc10, versionCode 13) adds multi-song setlist selection, compact 10 ms timing adjustments, scrolling titles and artists, louder instrument tones, Calm female (default), Calm male and Original. Retired voice settings fall back to Calm female. Male refrain uses Next.
Web RC7 adds tutorial autoplay and custom controls, animated part reordering in the editor and screenshot review, shorter count-in labels, optional full fretboard notes and graded Note and Chord quizzes with replayable mistakes. RC8 prevents the unstyled startup flash and fixes Android offline screenshot import. Android 2.0.0-rc8 (versionCode 11) is signed and published on android-downloads at 8fa9474. Run python3 android/check-import.py APK_PATH with Playwright and Chromium to verify packaged OCR on a cold cache. Signing run 52685533573 verified both update certificates. Check https://github.com/LemVIDev/BandClick/releases for anything newer, including prereleases. RC5 introduced redesigned tools and Settings. RC6 added a skippable animated welcome and three narrated tutorials for hosting, creating a song click track and importing screenshots. HD streaming has offline Android fallbacks. Settings → Help & about → Replay tutorial opens them again. Returning users should keep their saved data and tutorial completion.

## What to preserve
- Play has songs and metronome modes, tap tempo, exact ±1 BPM adjustment, subdivisions, accents, count-ins, part loops, stage view, setlists and practice audio.
- Songs has My Songs, Editor and Community. Keep song sections, bars, time signatures, cues, personal backups, screenshot import and timing adjustments. Treat detected bar counts, BPM and key as estimates.
- Tools has a searchable two-column grid. Keep Tuner, BPM & key detector, Chord Library, Scale Library, Chord Converter, Ear Training, Progression Builder and Circle of Fifths.
- Tuner has interactive instrument headstocks, manual and auto modes and reference sounds. Support guitar, bass, ukulele and chromatic tuning. The Scale Library has a practice metronome. The converter has Transpose, Capo and Easy Chords, with tap input, slash chords and no fixed chord count limit.
- Practice gets a dedicated screen with a large current chord, next chord, beat dots, highlighted sequence, loop, metronome, tempo and playback controls. Keep the fretboard optional here.
- Band has host/join, readiness, QR and manual codes. Keep scanning full-screen and non-scrollable. Hide the camera poster during startup.
- Settings opens from the gear and covers sound, voices, mixer, timing, music preferences, display, help and backups. Preserve existing local storage and the Android WebView origin.

## Design preferences
Mobile first. Near-black background, charcoal rounded cards, white text, lime outline icons and active states. Keep four bottom tabs. Use dark wood fretboards with metallic strings, inlays and highlighted notes. Prefer clear controls, short onboarding and contextual help. Avoid recurring update ads. Show real running-app screenshots for implemented changes. Label concept images and match approved layouts closely.

## How to continue
The repository is the source of truth. Start from current main, keep Android and web in sync and read AGENTS.md for build and release steps. Do not rebuild from an old standalone workspace generator. Keep future handoffs short by updating this file after releases.

Fresh chats need GitHub access for remote changes. Android builds can run without signing keys. Signing requires the original signing lineage and the owner's approval per run. If protected GitHub signing is unavailable, provide an unsigned handoff with its checksum for the owner. Never share private signing material in chats, commits or release files.

## Included AGENTS.md instructions

Read BandClick-Memory.md first. Check remote main and releases for changes from other workspaces. Keep that handoff current with releases. Use a feature branch for work awaiting publication. Production Render follows main. Do not publish an app update without user authorization.

### Build and test
- Run npm ci, node --test test/*.js, and npm start for the web app. Check the actual mobile views, fresh launch, saved data, tutorial replay and changed controls. Verify synchronization with two clients for timing changes.
- Edit index.html for shared client behavior, server.js for the web service, community/ for the shared library, tutorials/ for streamed media and android/app/src/main for native behavior. Keep public client configuration separate from privileged server credentials.
- Android uses JDK 17, SDK 35 and Gradle 8.11.1. From the repository root run python3 android/prepare.py followed by gradle -p android :app:assembleRelease. The script downloads a checksum-pinned public RC6 APK for offline media, OCR and client configuration. You can pass that signed APK path for offline preparation. Review the transform if tutorial code or assets change, especially offline clips and posters. Never commit generated assets.
- Alternatively dispatch gh workflow run android.yml --ref BRANCH -f sign=false and verify the run commit. Use gh run download RUN_ID -n unsigned. A fresh chat needs repository and Actions access.
- Before Android distribution, increment versionCode above the latest published build, update versionName in android/app/build.gradle.kts and align the display version. Keep com.lemvi.bandclick and the original signing lineage.

### Release
- Only request signing after checking the main commit, workflow and release changes. Verify android-release requires LemVIDev review and only permits main. If this cannot be confirmed, stay unsigned. Never approve signing on the owner's behalf. Dispatch gh workflow run android.yml --ref main -f sign=true only after setup. The owner approves each run on GitHub. Download the signed artifact and verify package, version, alignment, checksum and both certificates before release.
- If signing is unavailable, hand off the unsigned APK, commit ID, change notes and SHA-256. The trusted owner workspace can run bash android/sign-release.sh INPUT.apk OUTPUT.apk with Android Build Tools 35 on PATH. Do not generate new signing keys.
- Publish the approved signed BandClick.apk and SHA256SUMS.txt on android-downloads, update its README, then pin the new download commit in index.html and README.md on main. Create the corresponding GitHub prerelease. Verify the public binary byte-for-byte and check the live Render site. Never overwrite concurrent work. Report any physical-device checks still outstanding.

## Web home screen icon
The web server serves BandClick PNGs and the web app manifest from /icons/. Existing users may need to remove and recreate the browser shortcut. Android RC8 remains unchanged.

## RC9 release
Android 2.0.0-rc9 (12) and shared web client add first-launch charts, backing readiness, offset controls, opt-in online audio relay and timed setlists. The relay needs the updated server and clients. Owner-approved run 52735551214 signed versionCode 12 from 93a5fc1. Both certificates and the public APK and checksum on bb8e6c8 were verified. No native iOS release.
