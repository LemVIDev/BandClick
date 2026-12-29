# BandClick project memory

## Start a new chat
Continue BandClick from https://github.com/LemVIDev/BandClick. Read the current BandClick-Memory.md and AGENTS.md on main. Check the latest commits, web deployment and prereleases before editing. Keep existing saved songs and signing compatibility. My request follows.

## Product
BandClick helps bands rehearse and perform with synchronized clicks, song sections and spoken cues on their own phones. The web app is https://bandclick-rwdl.onrender.com/. Android adds local hotspot sessions, native background playback and offline assets. A browser may suspend playback when locked. BandClick does not mix live instruments.

## Current baseline
At this handoff, Android 2.0.0-rc6 (versionCode 9) and the web update are public. Check https://github.com/LemVIDev/BandClick/releases for anything newer, including prereleases. RC5 introduced redesigned tools and Settings. RC6 added a skippable animated welcome and three narrated tutorials for hosting, creating a song click track and importing screenshots. HD streaming has offline Android fallbacks. Settings → Help & about → Replay tutorial opens them again. Returning users should keep their saved data and tutorial completion.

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
