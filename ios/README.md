# BandClick for iPhone and iPad

This is a separate iOS 17+ application with bundle ID `com.lemvi.bandclick.ios`. Android RC8 uses WebView and native Android services. This target uses the same packaged interface, audio and music logic in WKWebView with Swift services for iOS. It does not navigate to the production website to launch. It has its own app storage and releases.

## Run in Xcode

For the complete Xcode source ZIP, unzip the whole package, keep the sibling tutorials folder in place and open `ios/BandClick.xcodeproj`. Select BandClick, choose a simulator and press Run. To build from a Git checkout on a Mac with Xcode 16 or newer, run these commands first.

```sh
cd ios
brew install xcodegen
python3 prepare.py
xcodegen generate
open BandClick.xcodeproj
```

The preparation script uses the repository's Android asset preparation script for the pinned public RC6 scanner assets and public community configuration. For offline preparation pass the verified public RC6 APK path to prepare.py. Re-run preparation when index.html changes. No Android installation or signing key is needed.

To use the prebuilt simulator app, unzip it and drag BandClick.app onto a compatible running iPhone or iPad simulator on a Mac. For an iPhone, sign in to Xcode with an Apple ID, select your team in Signing & Capabilities, select your paired device and Run. Use a unique bundle ID registered to your team. For TestFlight, use an enrolled Apple Developer Program team and an App Store Connect app. Archive with Xcode and distribute through Organizer. The unsigned device build is a development artifact, not an installable IPA.

## How the app works

- Play, Songs, Tools, Band, settings and tutorials use the same code, fonts, icons and styles as Android. The app bundles the three MP4 tutorials, voices, song parser and OCR worker for offline use.
- ClientServer serves allowlisted packaged files only on 127.0.0.1, using a random path and a port retained on the device for WebKit storage. The only forwarded endpoint is the online song finder. Screenshot recognition runs locally. Community and online sessions use the existing production services.
- LocalBand implements Android's BC2 session frames over TCP 42816. Connect to the same trusted Wi-Fi or hotspot, allow Local Network access and keep the app open. Online mode uses the production WebSocket server and four-letter codes. MIDI note-on events 60–64 use the shared pedal mappings.
- First-run data from the earlier iOS prototype is imported if there is no existing library. Android and browser libraries do not automatically transfer. Export a JSON backup in Settings → Backup & restore. On iOS, save a backup of the current library before restoring another. Restore replaces local songs and progressions after confirmation. Audio files and device settings are separate.
- iOS manages the permission prompts, media routing, file picker, confirmation dialogs, share sheet, haptic feedback and screen safe areas. In iOS Settings, allow camera access for QR and microphone access for the tuner and BPM and key tools.

## Validation

GitHub Actions builds unsigned simulator and device apps on the feature branch. The workflow tests the Swift compatibility model, builds the shared offline resources, verifies the videos and scanner, and captures actual simulator screens. Each large app ZIP is split for artifact transfer. Concatenate the aa and ab files in order before unzipping. The packaged downloads in chat are already combined.

Test physical devices before shipping. Check lock screen and background audio, headphones, section and voice timing, microphone, camera, MIDI, local Wi-Fi sessions, backing audio transfer, community login and synchronized starts against Android. Bluetooth and WebKit background scheduling can change timing. The simulator does not verify these behaviors.
