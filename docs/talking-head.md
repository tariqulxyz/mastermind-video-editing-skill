# Talking-head edits with motion graphics

For a video of one person speaking to camera, with animated text, callouts and cutaways added on top.
You build it from the toolkit's own pieces: `scripts/reel/reel.py` for the footage, Remotion components for the
graphics (`KineticText`, `LowerThird`, `Callout`, `CTAButton`, `LogoReveal`, `DeviceFrames`), and
`docs/sound.md` for the sound. There is no ready-made talking-head template in this repo: you compose the scenes.

## Pipeline (with gates)

1. **Inputs.** The speaker footage, the script or transcript, the brand (`brands/<id>.json`) and any assets (logos, screenshots, b-roll).
   Make a small proxy for fast previews: `ffmpeg -i source.mp4 -vf scale=-2:540 -crf 28 -an proxy.mp4`.
2. **Timing first.** Every graphic must be tied to when a word is spoken, so get word-level timings before designing anything.
   - Free path: `python scripts/reel/reel.py transcribe edit.json --lang bn` (Whisper, see `scripts/reel/README.md`). Read the
     result: reject a transcript that is in the wrong script or invents words.
   - Do not trust a chat model that "guesses" timestamps; they drift. Whatever the source, check it against the audio:
     the start of each phrase should line up with the end of a pause found by `silencedetect` (see `docs/sound.md`).
   - Write one timeline file (`src/data/timeline.ts`) from word **start** times. All animation reads from it.
3. **Find the jump cuts already in the footage.**
   `python scripts/talking-head/detect_cuts.py source.mp4` lists each hard cut with its time and frame. Plan to hide every one:
   a framing move lands on it, or a punch-in of 15% or more, or a graphic appears on that frame.
4. **Plan, then wait for approval.** Show a chapter table first, then a scene plan:
   `time | spoken line | framing | what animates | exact on-screen text | asset (or NEEDS)`.
   Ask for missing assets once, in one message.
5. **Build scene by scene.** Put the footage in `<OffthreadVideo>`, keep the speaker as one continuous shot, and reuse the
   components. Preview stills, not just code.
6. **QA before showing anything.**
   - Render stills at every key word (`node scripts/qc.mjs --stills-only ...`) and read every on-screen word in them.
   - Check safe areas (9:16 keeps the top 12% and bottom 20% clear), overlaps, clipping and Bangla conjuncts.
   - Check every planned jump-cut cover really lands on the cut frame.
7. **Render only when the user says so.** Full renders are slow. Use stills for review.

## What makes these edits look good

- **Story, not captions.** Give each idea a visual metaphor and use text as a keyword layer on top, not as the whole idea.
- **One continuous shot of the speaker,** moved between framings (full, tight, card, corner circle). Shrinking the speaker
  can reveal an animated scene behind; bring them back to full frame for the turning point and the call to action.
- **Something is always moving:** a slow camera push on the footage, gentle drift on background scenes. Use calm springs,
  without bounce, shake or glitch effects.
- **Three text levels** (hero, support, label) with a crisp fill and one soft diffuse shadow. Stacked offset shadows read as double text.
- **Readable time.** A hero word stays fully visible for at least 1 s, a four-word line for at least 1.2 s.
- **Sound under the voice** carries a lot of the polish. See `docs/sound.md`, and keep the voice clean and clearly on top.
- **Bangla:** animate by word, never by character, and use `textStyle()` from `remotion/src/lib/fonts.ts` (see `docs/typography.md`).

## Limits

- Words and timing come from the transcript you provide or generate. Whisper on noisy audio or heavy accents can be
  wrong, so review it before building on it.
- Showing a live web page in the video: capture a screenshot you are allowed to show, place it in `DeviceFrames`, and
  rebuild anything that must zoom or animate as a real component so text stays sharp. Pages behind a login or bot protection
  need a manual screenshot.
- Never copy another creator's logos, characters, brand names or exact layouts from a reference video. Take the technique, build an original.
