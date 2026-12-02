# Sound design and mixing

How to add sound to a video: a cue sheet synced to the picture, free licensed assets, a clean voice, a
balanced mix and a measured final loudness. Everything here uses free tools (FFmpeg, and Remotion's `<Audio>`).

The picture timeline is the source of truth. Audio cues are frame numbers on it.

## 1. Analyse before choosing anything

- **Probe:** `ffprobe -v error -show_streams -show_format <file>` (sample rate, channels, duration, fps).
- **Measure the voice:** `ffmpeg -i vo.wav -af ebur128=peak=true -f null -` (integrated LUFS, true peak, loudness range).
  `silencedetect=n=-40dB:d=0.4` finds pauses; `astats` shows DC offset and clipping.
- **Timing:** you need word-level timings for speech-synced cues. Use `python scripts/reel/reel.py transcribe` (Whisper,
  free, see `scripts/reel/README.md`), your editor's captions, or your own script. Convert seconds to frames:
  `frame = round(t * fps)`.
- **Picture events:** read your Remotion timeline and extract still frames at cuts, impacts, UI taps and logo hits.
- Say honestly what was analysed. You can measure levels and read waveforms. **Never claim to have listened** unless
  the user confirmed it by real playback.

## 2. Cue sheet (always, before sourcing)

A CSV in the project, for example `audio/cue-sheet.csv`:

`cue_id, frame_in, frame_out, timecode, trigger (word|visual|beat), category, description, intensity (1-5), asset_id, gain_db, notes`

Rules of taste:
- **Dialogue first.** Every sound decision keeps the words clear. At most one accent sound per 2-3 seconds in ads and demos.
  Comedy can be denser, but punchlines need space.
- **Comedy:** leave silence or a beat (6-12 frames) before the punchline sound. The hit lands on the reaction frame, not the line.
- **Motion:** whooshes start 2-4 frames before the movement peak. Impacts land on the contact frame. Risers end exactly on the cut.
- **UI demos:** soft clicks on tap frames. No click on every hover.
- **Music:** follows the emotion arc and changes on story turns. End on a resolved note or a tail-out, not a hard cut
  (unless the stop is the joke).
- **Silence is a tool:** drop the music before reveals and calls to action.
- **Brand sound:** one consistent sonic logo per brand.

## 3. Source assets (free first)

1. Check your own library and manifest for a match.
2. If nothing fits, use free sources one query at a time: Mixkit, Pixabay, Freesound (CC0 or CC-BY only), YouTube
   Audio Library (only for videos published on YouTube). Download only the specific files in the cue sheet, through
   the site's normal download. Never bulk-scrape.
3. **Verify every item at download time:** the license text on the item page, commercial use, attribution, platform
   limits and Content ID risk. Some stock music is registered in Content ID, so avoid it for client ads unless the license
   clears it. Never register stock audio in Content ID yourself. Reject Freesound `CC-BY-NC` and sampling licenses for commercial work.
4. Log every asset in the manifest (section 6) before you use it.
5. AI audio tools that use paid credits (text-to-speech, generated music or effects) are optional. Check the plan's
   license: free tiers often require attribution and forbid commercial use.

## 4. Process and mix (FFmpeg; never modify the raw file)

Work on copies in `audio/work/`. A typical voice-cleanup chain (tune per file, compare before/after stats):

```bash
ffmpeg -i raw/vo.wav -af "highpass=f=80,afftdn=nf=-25,deesser=i=0.4,acompressor=threshold=-18dB:ratio=3:attack=5:release=80:makeup=2,alimiter=limit=0.95" -ar 48000 work/vo_clean.wav
```

- **Ducking:** in Remotion, use `<Audio volume={(f) => ...}>` envelopes driven by the cue sheet (music 12 to 18 dB under
  speech, 6-10 frame ramps). In FFmpeg, use `sidechaincompress` with the voice as the key:

  ```bash
  ffmpeg -i music.wav -i work/vo_clean.wav -filter_complex "[0:a][1:a]sidechaincompress=threshold=0.05:ratio=8:attack=20:release=300[m];[m][1:a]amix=inputs=2:normalize=0[out]" -map "[out]" work/mix.wav
  ```
- **Loudness targets (final mix):** social, YouTube and web about -14 LUFS integrated with true peak at or below -1 dBTP;
  dialogue-heavy education -16 LUFS; broadcast per the client's spec. Dialogue sits about 6-10 LU above music. Use a
  two-pass `loudnorm`: measure first, then apply with the measured values.

  ```bash
  ffmpeg -i work/mix.wav -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null -
  ```
- **Hygiene:** 48 kHz, 5-20 ms fades on every clip edge (no clicks), voice centred and mono-compatible, effects panned
  subtly, no inter-sample clipping (check true peak again after encoding to AAC).
- **Remotion:** `<Audio src={staticFile('audio/...')} />` inside `<Sequence from={frame}>`, `startFrom` / `endAt` for
  trims. Keep every cue frame in one `audioCues.ts` generated from the cue sheet, so a sync fix is a one-line edit.

## 5. QC before delivery

- Re-measure the final file with `ebur128=peak=true`: report integrated LUFS, true peak and loudness range.
- `silencedetect` for unintended gaps, `astats` for clipping and DC offset, `volumedetect` max at or below -1 dB.
- Check sync at key cues: extract frames at the cue timestamps and compare against a `showwavespic` image.
- List the cues that need **human listening** (taste, comedy timing, music emotion) and mark them unverified until the user confirms.

## 6. Files and manifest

Keep raw audio untouched. Keep large audio out of Git: Git holds cue sheets, manifests and code only.

Manifest (`audio-manifest.csv`, one per project):
`asset_id, file_name, source_url, creator, license, license_url, attribution_text, commercial_ok, content_id_risk, platform_limits, downloaded_on, permitted_use, projects_used`

## 7. Hard rules

- Free resources first. No purchases, paid credits, paid libraries or new tools without the user's approval.
- Never overwrite raw audio. Never redistribute stock assets as standalone files or packs.
- No credentials in files, logs or manifests.
- Publishing or delivering externally needs the user's explicit approval.
