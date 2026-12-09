# Electrance

**A free, accessible electronic music studio that runs in your browser.**
Live at **[electrance.xyz](https://electrance.xyz)**

![Electrance](img/og.png)

Electrance lets anyone arrange songs, sequence melodies, design synth sounds and export their music without installing anything. It started as a high school project focused on accessibility: alongside the browser studio, it includes gesture-control tools so people with limited mobility can play notes and control the computer with hand movements.

## What's inside

| Part | What it does | Tech |
| --- | --- | --- |
| `index.html`, `team.html`, `support.html` | Marketing site | Static HTML/CSS, DM Sans, no framework |
| `studio.html` | The music studio: arranger, piano-roll sequencer, synth editor, WAV/MIDI export | Web Audio API, [Tone.js](https://tonejs.github.io/), vanilla JS |
| `tools/virtual-keyboard` | Gesture-controlled on-screen keyboard | Python, OpenCV, MediaPipe |
| `tools/hand-python` | Gesture mouse and volume control | Python, OpenCV, MediaPipe, pycaw |
| `tools/music_recommender` | Mood-based music recommender from a webcam | Python, Keras, Streamlit |

### Studio features
- **Arrange**: lay out patterns across bars and loop sections
- **Sequence**: piano-roll pattern editor with layers and velocity
- **Synth**: 3 oscillators, noise, filter, amp and modulation envelopes, 2 LFOs and effects, plus 36 presets
- **Export**: WAV audio, MIDI for any DAW, and JSON project files
- **AI guide**: an in-studio assistant chat (Voiceflow)
- Works offline as an installable web app (PWA manifest)

## Run it locally

No build step is needed:

```bash
git clone https://github.com/milgupta/electrance-studio.git
cd electrance-studio
python3 -m http.server 8000
# open http://localhost:8000
```

Gesture tools (desktop, needs a webcam):

```bash
cd tools/virtual-keyboard
pip install -r requirements.txt
python virtual_keyboard.py
```

## Deploy

The site is fully static and is served by GitHub Pages from the `main` branch. `CNAME` points it at `electrance.xyz`.

## Credits and license

The studio's sequencer and synth engine are built on **[PulseQueue](https://github.com/valent-in/pulseq)** by valent-in, licensed under GPL-3.0. Electrance is released under the same license: see [`LICENSE`](LICENSE).

DM Sans is licensed under the SIL Open Font License (`fonts/OFL.txt`).

Built by **Milan Gupta**.
