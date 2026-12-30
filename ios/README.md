# BandClick for iPhone and iPad

This SwiftUI app targets iOS and iPadOS 17 or later. Its bundle ID is `com.lemvi.bandclick.ios`. It stores its own songs on the device. Android builds, Android signing keys and the web deployment are separate.

## Run in Xcode

Keep the sibling `tutorials` folder beside `ios`. The project bundles the three existing MP4s at build time. If using a source package with a generated project, open `ios/BandClick.xcodeproj`. From a Git checkout on a Mac with Xcode 16 or newer, generate the project first.

```sh
cd ios
brew install xcodegen
xcodegen generate
open BandClick.xcodeproj
```

Select BandClick, choose an iPhone or iPad simulator and press Run. A built simulator app can also be installed by dragging the unzipped BandClick.app onto a running compatible Simulator. Simulator builds cannot be installed on an iPhone.

For a device, sign in to Xcode with an Apple ID, select the app target and choose your team in Signing & Capabilities. Use automatic signing and a unique bundle identifier registered to your team. Select your paired iPhone, enable Developer Mode if requested and press Run. For TestFlight, use an enrolled Apple Developer Program team with the matching App Store Connect app. Archive for iOS and distribute through Xcode Organizer. No signing credentials are included here.

## Try it

- In Play, choose the sample song, set the count-in and tap Start. Switch to Metronome for tap tempo and subdivisions.
- In Songs, make a song or choose a screenshot. Apple Vision reads the selected image locally. A crop with a BPM, meter and rows like “Verse 8 bars” works best. Verify the suggested tempo and meter, which default to 120 BPM and 4/4 if missing. Use Edit to reorder parts before saving.
- To copy songs from Android or the web, use Settings → Backup & restore → Export backup there. Transfer the JSON to Files on the iPhone. Choose Songs → Import songs from backup. Import adds only supported song timing and parts, skips identical copies and leaves existing songs in place. Keep the original backup. Cues, backing audio, saved progressions, setlists and preferences are outside this import.
- In Tools, try note or chord recognition and tap a guitar fret to hear a note.
- In Band, choose Host online session, then join on another device with the four-letter code or online QR. Start playback from the host's Play tab. Online sessions use the existing BandClick server. A supported camera and permission are required for QR scanning. Use the code on other devices.
- Replay the bundled tutorials from Settings. They demonstrate the Android layout, so the placement of some controls differs on iOS.

## Validation and scope

The iOS workflow runs only on the development branch or by manual dispatch. It tests timing, import and session decoding, builds unsigned simulator and device apps, checks the tutorial resources and launches the app in Simulator. No workflow publishes an Apple release. Run the Swift checks on macOS with the following commands.

```sh
swiftc -enable-bare-slash-regex BandClick/Song.swift Tests/main.swift -o /tmp/bandclick-check
/tmp/bandclick-check
```

Before distribution, check physical iPhone and iPad audio, silent switch, locked screen, route changes, interruption recovery, real screenshot recognition, camera permission and timing against two or more band devices. Shared sessions assume an online host and a stable clock. Bluetooth devices can add audible latency. This first version does not include Android hotspot hosting, MIDI, spoken section cues, the community library, backing tracks or the full Android tools collection.
