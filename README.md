# BandClick

Run the server with Node 18 or newer. Install dependencies with `npm install` and run `npm start`. The default port is 8080. Set `PORT` to use a different one. Run the timing tests with `node --test`.

## Stage view

Start playback on **Play** to open Stage. The numbered tiles show the beat. The lime bar count includes the current bar. The next part appears beside it.

- Tap **BandClick** at the top to minimize without stopping playback. Tap **Stage** on the Play tab to return.
- The host can tap a segment of the progress bar or use the previous and next buttons to jump between parts. Toggling the loop restarts the current part.
- In metronome mode, the host can change tempo with the minus and plus buttons. Members follow the host and can minimize their own display.

## Checking speaker sync

1. Load the same build on every phone, open **Band**, and host or join a session. The server shares the start time and song. Each phone plays the clicks locally.
2. Under **This device**, enable **Match speaker timing in band sessions** and start with **Latency fix** at 0 ms. Previously saved nonzero calibrations keep their manual setting by default.
3. Put the phones side by side. Use the same click sound on both. Try 60 BPM with the spoken countdown off. If a phone consistently sounds late, move its slider right a few milliseconds. Move left if it sounds early. The adjustment is saved on that phone.
4. Check a few starts and listen again several minutes into a song. For a closer check, record both phones with a third device at the same distance from each speaker and compare click onsets.

## How timing works

Each session starts with five quick clock samples. The client gathers 20 samples, then refreshes one every two seconds. It estimates the offset from the five fastest recent round trips. Both host and members convert the same server time into their local audio clock.

Automatic timing uses the browser's output timestamp when available, then falls back to reported audio latencies or zero. Estimates vary by phone. The slider adds a manual adjustment. During playback the scheduler gradually corrects drift on future clicks and skips missed beats after a pause. Speech remains on the phone's separate text-to-speech engine.

## Song finder

Open **Songs → Song finder** and enter a song title. Add the artist or version to narrow the results. No API key is required.

- **Google BPM** searches for tempo and time signature. **Google parts** searches for section lengths. Both show results inside BandClick. Close the results with **×** and enter the timing you find below. Opening a source link takes you to that site.
- **Search Wikipedia** checks English Wikipedia for published timing information. Select the matching article, then tap **Use** to apply the tempo or meter.

Check that the results match your recording. Section counts are often incomplete. BandClick does not copy Google results into the song automatically.

### Google search settings

BandClick uses the shared Google Programmable Search Engine by default. Only tapping a Google search button loads the [Google Search Element](https://developers.google.com/custom-search/docs/element) and sends the query to Google. Results depend on the sites selected in the [search engine control panel](https://programmablesearchengine.google.com/controlpanel/all).

To use a different engine on one device, open **Google search settings**, enter its public search engine ID (cx) and tap **Save on device**. Never enter a private key. Tap **Use default** to restore the shared engine. If you already ran a Google search, reload BandClick after switching engines.

### Saving an arrangement

Enter the tempo and meter and choose the input format.

- **Bar counts** accepts one part per line, such as `Intro 4` or `Verse 1: 8 bars`.
- **Timestamps** accepts lines such as `0:02 Intro`, `0:10 Verse 1` and `0:26 End`. The first timestamp is the first downbeat. The final End marker is required. The calculation assumes a steady quarter-note BPM, uses the chosen meter and rounds to whole bars. Check for pickups, partial bars and tempo changes.

Review the preview and press **Save as new song**. This adds an editable copy to the current browser's local library. You can also open the finder directly by appending `#song-finder` to the app URL.
