# reel: FFmpeg-first social video pipeline

One dependency-free Python script (`reel.py`) plus grade presets. It turns an edit decision list (EDL, JSON) into a
QC-checked MP4, renders only what changed, and remuxes audio-only changes without touching the video.
Used by the Motion Director for Quick and Smart edits; Remotion stays for graphics, typography and library templates.

**Privacy:** the EDL's `work_dir` (default: the EDL's folder) holds caches, outputs and transcripts. `reel.py` refuses
to run when it is inside a Git repository. Keep EDLs for private footage outside this repo too
(e.g. `$MVES_WORK/<project>/edit.json`).

## Commands

```bash
python reel.py mode   edit.json                 # quick | smart | premium, and why
python reel.py run    edit.json --preview       # 540x960 Quick Sync preview: check cut, framing and sync
python reel.py run    edit.json --version v01   # HD final: ingest → render (changed shots only) → mix → QC
python reel.py mix    edit.json --version v02   # audio-only change: re-mix and remux (video bytes unchanged)
python reel.py qc     edit.json --version v01   # QC report again
python reel.py transcribe edit.json --lang bn   # optional, whisper.cpp (see below)
python reel.py captions   edit.json --lang bn   # optional: timeline SRT; set captions.mux to embed it
python -I -m unittest discover -s tests         # regression tests (synthetic data only)
```

## EDL

```json
{
  "name": "reel", "fps": 30, "size": [1080, 1920], "grade": "warm-natural", "loudness": -14, "fade_out": 0.6,
  "mode": "auto",
  "sources": { "A": "<path to clip>", "B": "<path to clip>" },
  "song": { "path": "<song file>", "start": 15.5, "length": 31, "volume": 0.8 },
  "captions": { "enabled": false, "lang": "bn", "lang3": "ben", "mux": false },
  "shots": [
    { "src": "B", "in": 89.8, "beats": 2, "zoom": 1.6, "cx": 0.48, "cy": 0.63 },
    { "src": "A", "in": 138.2, "beats": 8, "speed": 0.75 },
    { "src": "A", "in": 150.4, "dur": 4.9, "music": false, "gain": 6.0 }
  ]
}
```

- `beats` places a shot on the song's beat grid (cumulative rounding, so cuts never drift); `dur` (seconds) is for
  shots after the music, or edits without a song. `song.start` snaps to the nearest downbeat.
- `zoom`/`cx`/`cy` reframe the same camera (crop); no invented angles. `music: false` keeps the shot's own sound
  (extra denoise, higher gain) while the song fades out.
- `mode`: `auto` (default), or force `quick` / `smart` / `premium`.

## Modes (auto)

| Mode | Chosen when | Differences |
|---|---|---|
| Quick | Short simple cut, no song, ≤ 8 shots | LUT grade + denoise, no sharpening, x264 `veryfast` CRF 18 |
| Smart | Song/beat sync, captions, > 8 shots or speed changes | + `cas` sharpening, motion-to-beat nudge (±6 frames), x264 `veryfast` CRF 17 |
| Premium | `graphics`, several `formats`, or `purpose` ad/brand/client | + `minterpolate` slow motion, x264 `medium` CRF 17; graphics belong in Remotion |

Slow motion in Quick/Smart uses a cheap frame blend; motion interpolation (~21× slower than real time) is Premium only.

## Caches (in `work_dir/cache/`)

| What | Key | Built |
|---|---|---|
| Source: 48 kHz WAV, motion track, contact sheet | path + size + mtime | once, one decode pass |
| Song: WAV + 3 analysis bands, beat grid | path + size + mtime | once; music is always mixed from the WAV (decoding the MP4 inside the mix shifted it 35 ms) |
| Grade LUT (Hald CLUT, rgb24) | preset chain | once per preset |
| Shot render | source, timing, full filter graph, LUT, exact encoder arguments | per changed shot |
| Joined video / mix | list of shot keys / audio parts + song settings | per change |

`cache/timings.json` records ingest, beats, render (and how many shots were actually rendered), mix, QC and totals.

## QC (automatic, one pass)

Resolution, fps, H.264/yuv420p, loudness (target ±1.5 LU), true peak ≤ −1 dBFS, no black or frozen segments (fade-out
excluded), cuts within 1 frame of the plan, music offset ≤ 20 ms (envelope cross-correlation against the song WAV),
one contact-sheet frame per shot. Report: `out/<name>_<version>_qc.json` and `_sheet.jpg`. Sync tolerance for social
reels: ±1 frame on cuts, ±20 ms on music; investigate only outside that.

## Transcription and captions (optional)

FFmpeg's built-in `whisper` filter (whisper.cpp) with the multilingual `ggml-small.bin`
(MIT; ggerganov/whisper.cpp on Hugging Face, SHA-256 `1be3a9b2…a987b`), stored outside the repo at
`~/MVES-Models/whisper/` (or `$MVES_WHISPER_MODEL`). On a 4-core laptop CPU it runs about 2.5× slower than real time.
Transcripts whose letters are mostly not in the requested script are rejected (Whisper hallucinated Armenian/Korean
fragments on noisy, music-free child speech). Use for clear speech; always review captions before publishing.
