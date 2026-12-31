# BandClick

**One band. One click.**

[Open BandClick](https://bandclick-rwdl.onrender.com/) · [Download Android 2.0 RC13](https://raw.githubusercontent.com/LemVIDev/BandClick/51a0960da3275c362bf8deed4f11831d2517c1f7/BandClick.apk) · [Release notes](https://github.com/LemVIDev/BandClick/releases/tag/v2.0.0-rc13)

BandClick gives bands and worship teams a budget-friendly way to share a click track without investing in an expensive in-ear monitor (IEM) setup. Each musician can use their own phone and earphones to follow the same beat, count-ins and song cues.

BandClick can mix the click, voice and a selected backing file on each device. For a personal mix of live vocals and instruments, you’ll still need a monitoring system.

## Running the server

See [Cloudflare staging and rollback](CLOUDFLARE.md) for the optimized build. Run the fallback server with Node 22.12 or newer. Install dependencies with `npm install` and run `npm start`. The default port is 8080. Set `PORT` to use a different one. Run the timing and Song Finder tests with `node --test`.

## Stage view

Start playback on **Play** to open Stage. The numbered tiles show the beat. The lime bar count includes the current bar. The next part appears beside it.

- Tap **BandClick** at the top to minimize without stopping playback. Tap **Stage** on the Play tab to return.
- The host can tap a segment of the progress bar or use the previous and next buttons to jump between parts. Toggling the loop restarts the current part.
- In metronome mode, the host can change tempo with the minus and plus buttons. Members follow the host and can minimize their own display.

## Connecting the band

The web app uses the current site automatically for hosting and typed session codes. Scanning a host QR code uses its connection for that session only. Old saved addresses do not override the web app.

## Checking speaker sync

1. Load the same build on every phone, open **Band**, and host or join a session. The server shares the start time and song. Each phone plays the clicks locally.
2. Under **This device**, enable **Match speaker timing in band sessions** and start with **Latency fix** at 0 ms. Previously saved nonzero calibrations keep their manual setting by default.
3. Put the phones side by side. Use the same click sound on both. Try 60 BPM with the spoken countdown off. If a phone consistently sounds late, move its slider right a few milliseconds. Move left if it sounds early. The adjustment is saved on that phone.
4. Check a few starts and listen again several minutes into a song. For a closer check, record both phones with a third device at the same distance from each speaker and compare click onsets.

## How timing works

Each session starts with five quick clock samples. The client gathers 20 samples, then refreshes one every two seconds. It estimates the offset from the five fastest recent round trips. Both host and members convert the same server time into their local audio clock.

Automatic timing uses the browser's output timestamp when available, then falls back to reported audio latencies or zero. Estimates vary by phone. The slider adds a manual adjustment. During playback the scheduler gradually corrects drift on future clicks and skips missed beats after a pause. The same Web Audio clock schedules each countdown number and its click at the same time. The previous phone speech delay setting is no longer used. The speaker timing adjustment still affects both together.

## Spoken cues

Under **Band → This device**, use **Test voice** while stopped to hear the built-in English voice. Turn **Spoken countdown before each part** off for clicks alone. BandClick prepares these clips when audio first starts, including when hosting or joining. It does not need the phone's speech service.

The part name comes just before the countdown. Numbers occupy the final beats of the bar, up to three. Numbered sections use their base name, such as “Verse” for “Verse 2”. Unrecognized names use “Next part” and Stage shows the original name. Very short transitions prioritize the numbers when the name cannot fit. Stop or jump cancels queued audio immediately.

Voice clips are already embedded in the web page. To regenerate them during development, run `python3 tools/build-voice.py` from the project root with FFmpeg and its Flite filter (SLT voice) installed.

## Song finder

Open **Songs → Song finder**. No user signup or personal API key is required.

- **Find song** checks the Apple catalog for the recording length and English Wikipedia for timing. When an article matches the song and performer, BandClick also checks its Wikidata item for a published BPM (P1725). Follow the source links to check the version. Missing timings stay blank.
- If enabled, Gemini receives the song query and candidate timing sentences from Wikipedia. It can select relevant sentences. The browser extracts the reported timing directly from the selected text. This can yield only a few sections. Check their order and add any missing parts and repeats.
- The preview compares the draft length at a steady quarter-note BPM with the recording and warns if they differ by more than 5% or five seconds, whichever is greater. The recording length never changes tempo or section counts.
- Tap **?** beside **Import screenshot** for a Google search example using the song title and artist.
- **Import screenshot** reads tables and lists such as `Intro (8 bars)` and `Intro: 4 bars` in light or dark screenshots. Include the title, artist, BPM, meter and full section list. The title and artist you entered take precedence. The first scan downloads the English Tesseract.js reader and language data from the BandClick server. The image stays on your device. BandClick discards the image and raw text after reading them.

### Reviewing a scan

Check the popup before saving. Tap any value to edit it.

- A “Bars at … BPM” heading takes priority. On a clearly labeled two-tempo table, check the first column against the preview. BandClick also recognizes rounded double-time pairs such as 78 and 155 BPM when labeled. A labeled double-time tempo stays available as an alternative. Changing the BPM leaves the bar counts unchanged.
- Repeated sections stay in order. Combined names stay together unless the individual counts are explicit and add up to the section total.
- Measure numbers include both ends. For example, measures 25–37 give 13 bars. Check the highlighted counts. If a measure span disagrees with the stated length, enter the correct count.
- If a range such as 8–12 bars remains open, the total shows a range too. Choose a length or type a count before continuing. Missing lengths keep the total unknown.

**Add to songs** saves a new copy to this browser. **Edit in finder** transfers the draft for further editing, using `?` for missing bar counts. Replace each question mark before saving.

### Saving an arrangement

Enter the tempo and meter and choose the input format.

- **Bar counts** accepts one part per line, such as `Intro 4` or `Verse 1: 8 bars`.
- **Timestamps** accepts lines such as `0:02 Intro`, `0:10 Verse 1` and `0:26 End`. The first timestamp is the first downbeat. The final End marker is required. The calculation assumes a steady quarter-note BPM, uses the chosen meter and rounds to whole bars. Check for pickups, partial bars and tempo changes.

Review the preview and press **Save as new song**. This adds an editable copy to the current browser's local library. You can also open the finder directly by appending `#song-finder` to the app URL.

### Optional article filtering on Render

Use a dedicated [AI Studio project](https://aistudio.google.com/apikey) with billing **disabled**. Set `GEMINI_API_KEY` as a secret environment variable on the web service and redeploy. Never put it in the web page or commit it. Check [model availability and quotas](https://aistudio.google.com/rate-limit) first. The app cannot check billing status. Google may use free-tier inputs and responses to improve its products.

`POST /api/song-finder` accepts JSON with `title` and optional `artist` (160 characters each). It uses Gemini 3.5 Flash-Lite structured text generation without the Google Search grounding tool. No automatic paid fallback is configured. Without a key or if generation fails, the review still opens with available metadata and Wikipedia details.

Identical searches share one running request. Up to 100 metadata results are cached in server memory for one hour across users. The service allows five uncached requests per minute and 100 per Pacific day per process. Restarting resets the counters and cache. Google applies its own project limits. Session playback never calls Gemini.
