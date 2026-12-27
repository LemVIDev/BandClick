# BandClick

Run the server with Node 18 or newer. Install dependencies with `npm install` and run `npm start`. The default port is 8080. Set `PORT` to use a different one. Run the timing tests with `node --test`.

## Checking speaker sync

1. Load the same build on every phone, open **Band**, and host or join a session. The server shares the start time and song. Each phone plays the clicks locally.
2. Under **This device**, enable **Match speaker timing in band sessions** and start with **Latency fix** at 0 ms. Previously saved nonzero calibrations keep their manual setting by default.
3. Put the phones side by side. Use the same click sound on both. Try 60 BPM with the spoken countdown off. If a phone consistently sounds late, move its slider right a few milliseconds. Move left if it sounds early. The adjustment is saved on that phone.
4. Check a few starts and listen again several minutes into a song. For a closer check, record both phones with a third device at the same distance from each speaker and compare click onsets.

## How timing works

Each session starts with five quick clock samples. The client gathers 20 samples, then refreshes one every two seconds. It estimates the offset from the five fastest recent round trips. Both host and members convert the same server time into their local audio clock.

Automatic timing uses the browser's output timestamp when available, then falls back to reported audio latencies or zero. Estimates vary by phone. The slider adds a manual adjustment. During playback the scheduler gradually corrects drift on future clicks and skips missed beats after a pause. Speech remains on the phone's separate text-to-speech engine.
