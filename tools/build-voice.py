"""Regenerate the inline 16 kHz voice clips with FFmpeg + Flite (no network)."""
import array
import base64
import json
from pathlib import Path
import subprocess
import sys

page = Path(__file__).resolve().parent.parent / 'index.html'
# Short clips share one speaker. Leading silence would shift the audible count.
phrases = {
    **{'cue:chorus:'+str(i): prefix+'chorus in' for i, prefix in enumerate(['', 'first ', 'second ', 'third '])},
    'in': 'in', **{'ord'+str(i): word for i, word in enumerate('first second third fourth fifth sixth seventh eighth'.split(), 1)},
    '3': 'three', '2': 'two', '1': 'one', 'go': 'go',
    'fast3': 'three', 'fast2': 'two', 'fast1': 'one',
    'intro': 'intro', 'verse': 'verse', 'chorus': 'chorus',
    'prechorus': 'pre chorus', 'postchorus': 'post chorus',
    'bridge': 'bridge', 'instrumental': 'instrumental', 'solo': 'solo',
    'outro': 'outro', 'interlude': 'interlude', 'break': 'break',
    'breakdown': 'breakdown', 'refrain': 'refrain', 'ending': 'ending',
    'tag': 'tag', 'hook': 'hook', 'next': 'next part',
}
clips = {}
for key, text in phrases.items():
    raw = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-f', 'lavfi', '-i', 'flite=voice=slt:text=' + text,
        '-af', 'highpass=f=100,acompressor=threshold=0.06:ratio=3:attack=3:release=60,atempo=' + ('1.7' if key.startswith('fast') else '1.14'),
        '-ar', '16000', '-ac', '1', '-f', 's16le', '-'
    ])
    pcm = array.array('h', raw)
    if sys.byteorder != 'little':
        pcm.byteswap()
    peak = max(map(abs, pcm))
    voiced = [i for i, x in enumerate(pcm) if abs(x) > peak * 0.016]
    pcm = pcm[max(0, voiced[0]-48):voiced[-1]+200]
    for i, x in enumerate(pcm):
        gain = min(1, i/32, (len(pcm)-i-1)/100)
        # Bring out the soft initial "th" on phone speakers, without cutting it.
        if text == 'three':
            gain *= 1 + 2.8 * max(0, 1 - i / (420 if key == 'fast3' else 1000))
        pcm[i] = round(max(-22500, min(22500, gain*x*22500/peak)))
    print(key, len(pcm)/16000)
    if sys.byteorder != 'little':
        pcm.byteswap()
    clips[key] = base64.b64encode(pcm.tobytes()).decode('ascii')

source = page.read_text()
start = source.index('<script type="application/json" id="voiceData">') + len('<script type="application/json" id="voiceData">')
end = source.index('</script>', start)
page.write_text(source[:start] + '\n' + json.dumps(clips, indent=2) + '\n' + source[end:])
