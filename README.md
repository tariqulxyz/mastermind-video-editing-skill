# Mastermind Video Editing Skill

**Free video-editing skill for Claude Code.** Tell it what video you want, in Bangla or English. It chooses
the editing approach, cuts your footage with FFmpeg, edits talking-head videos, plans and mixes the sound, builds
animated graphics with Remotion, and checks the result before showing it to you. You don't pick templates or paste prompts.

> **Licence note / লাইসেন্স নোট:** The code in this repo is MIT. The animation engine **Remotion** is *not* MIT: it is free for individuals and teams of up to 3 people. Larger companies need a Remotion Company License. Check <https://www.remotion.dev/docs/license> before using it commercially.
>
> এই রিপোজিটরির কোড MIT লাইসেন্সে। তবে ভিডিও অ্যানিমেশনের জন্য ব্যবহৃত **Remotion** MIT নয়: ব্যক্তি ও ৩ জন পর্যন্ত দলের জন্য ফ্রি, বড় কোম্পানির জন্য Company License লাগে। বাণিজ্যিক কাজের আগে শর্ত দেখে নিন।

## Who is this for / কার জন্য

- Claude Code ব্যবহার করেন এমন creator, editor বা marketer
- যাঁরা নিজের footage, talking-head video, reel বা course promo বানাতে চান
- যাঁরা বাংলা বা ইংরেজিতে ভিডিও বানাতে চান

**লাগবে:** Claude Code, Git, Node.js, Python 3 এবং FFmpeg। Windows-এ এগুলো installed ও PATH-এ থাকতে হবে। না পারলে Facebook পেজে মেসেজ করুন।

[![Subscribe on YouTube](https://img.shields.io/badge/YouTube-Subscribe-red?logo=youtube&logoColor=white)](https://www.youtube.com/@BuildWithTariq)
[![Follow on Facebook](https://img.shields.io/badge/Facebook-Follow-1877F2?logo=facebook&logoColor=white)](https://www.facebook.com/mastermindcreativenetwork/)

**ভালো লাগলে** [Build With Tariq YouTube চ্যানেল](https://www.youtube.com/@BuildWithTariq) সাবস্ক্রাইব করুন এবং
[Mastermind Creative Network Facebook পেজ](https://www.facebook.com/mastermindcreativenetwork/) ফলো করুন।
আরও ফ্রি রিসোর্স ও টিউটোরিয়াল সেখানেই পাবেন। রিপোজিটরিতে ⭐ Star দিয়ে রাখুন, যাতে পরে সহজে খুঁজে পান।

**Found this useful?** Subscribe to [Build With Tariq on YouTube](https://www.youtube.com/@BuildWithTariq) and
follow [Mastermind Creative Network on Facebook](https://www.facebook.com/mastermindcreativenetwork/) for more free resources.
Star this repo so you can find it again.

![Sample frames from the KineticPromo template with Bangla text (9:16)](docs/preview/kinetic-promo-9x16.jpg)

![Sample frames from the KineticPromo template with English text (9:16)](docs/preview/kinetic-promo-9x16-en.jpg)

*Frames from the built-in `KineticPromo` template, rendered with the demo brand: Bangla text (top) and English text (bottom).*

## What it can do

| You say | What happens |
|---|---|
| "Cut my trip clips into a 20-second reel synced to this song" | FFmpeg pipeline: edit list, 540p preview, HD render, beat-synced cuts, automatic QC |
| "Edit my talking-head video and add animated text and callouts" | Timing from a transcript, jump cuts found and hidden, a scene plan for your approval, then graphics built from the components |
| "Add sound effects, music and clean up my voice" | Cue sheet synced to the frames, free licensed assets with a license log, voice cleanup, ducking, loudness check |
| "Make a 9:16 Bangla promo for my course" | `KineticPromo` template: kinetic hook, benefit checklist, logo and CTA |
| "Show my website in a video" | `WebsiteShowcase` template: device frame, smooth scroll, callouts, logo end card |
| "Turn these numbers into a short video" | `DataStory` template: count-up stats, bar chart, source line |

Every template renders in 16:9, 9:16 and 1:1 with a layout made for each shape (not a crop). The template text is placeholder text: replace it with your own.

## Quick start

You need [Claude Code](https://claude.com/claude-code), [Git](https://git-scm.com/), [Node.js](https://nodejs.org/),
[Python 3](https://www.python.org/) and [FFmpeg](https://ffmpeg.org/) on your PATH.

```bash
git clone https://github.com/tariqulxyz/mastermind-video-editing-skill.git
cd mastermind-video-editing-skill
node scripts/install-skill.mjs          # installs the skill into ~/.claude/skills
cd remotion && npm ci                   # only needed for animated graphics
```

Then open Claude Code in any folder and ask for a video:

> Make a 9:16 Bangla promo for my course. Ask me for the hook, the benefits and the offer.

Checked on Windows with Node.js 26, Python 3.15 and FFmpeg 9.0: the reel pipeline's unit tests, the TypeScript
check and the still-frame QC all pass. Full video renders depend on your machine and footage.

## What's inside

| Path | Contents |
|---|---|
| `skills/mastermind-video-editing/SKILL.md` | The skill: how Claude picks the mode, plans, builds and checks a video |
| `scripts/reel/` | FFmpeg-first footage pipeline: Quick, Smart and Premium modes, caching, previews, beat sync, optional captions, QC |
| `scripts/talking-head/` | `detect_cuts.py`: finds every jump cut in a video (time and frame) so you can hide each one |
| `remotion/` | Remotion 4 project: layout, brand, font and motion helpers, components, three templates, visual QC |
| `catalog/` | Motion techniques (what exists, what is planned) and outside references with their licenses |
| `brands/` | Brand profile schema and a `demo-light` example. Copy it to add your own brand |
| `docs/` | `sound.md` (cue sheet, free assets, voice cleanup, ducking, loudness), `talking-head.md`, workflow, Bangla typography, research rules, licensing and security notes |

## Use your own brand

Copy `brands/demo-light.json`, change the colours, fonts and logo, then register it in
`remotion/src/lib/brand.ts`. Pass its `id` as `brandId` when you render.

## বাংলায় (Bangla)

এই স্কিল দিয়ে আপনি বাংলা বা ইংরেজিতে ভিডিও বানানোর নির্দেশ দিতে পারেন।

- বাংলা লেখা শব্দ ধরে অ্যানিমেট হয়, তাই যুক্তাক্ষর ভাঙে না।
- ফন্ট (Anek Bangla, Hind Siliguri, Noto Sans Bengali) সঙ্গেই আছে, রেন্ডারের সময় ইন্টারনেট লাগে না।
- দরকার হলে বাংলা সংখ্যা (০-৯) ব্যবহার করা যায়।
- ক্যাপশন ঐচ্ছিক: Whisper দিয়ে বাংলা ট্রান্সক্রিপ্ট হয়, তবে প্রকাশের আগে নিজে মিলিয়ে নিন।

**কীভাবে শুরু করবেন**

1. Claude Code, Git, Node.js, Python ও FFmpeg ইনস্টল করুন।
2. ওপরের **Quick start**-এর কমান্ডগুলো চালান।
3. Claude Code খুলে লিখুন, যেমন: *"আমার কোর্সের জন্য ৯:১৬ বাংলা প্রোমো বানাও। হুক, সুবিধা আর অফার আমাকে জিজ্ঞেস করো।"*

আরও ফ্রি রিসোর্স ও টিউটোরিয়ালের জন্য [YouTube চ্যানেল](https://www.youtube.com/@BuildWithTariq) সাবস্ক্রাইব করুন
এবং [Facebook পেজ](https://www.facebook.com/mastermindcreativenetwork/) ফলো করুন।

## Licenses and limits

- The files in this repository are MIT licensed (see `LICENSE`).
- **Remotion** is not MIT. It is free for individuals and teams of up to 3 people; larger companies need a
  Company License. Check the current terms at <https://www.remotion.dev/docs/license> before commercial use.
- Fonts are SIL Open Font License 1.1.
- The sample data and demo copy in the templates are placeholders. Replace them before publishing.
- Songs, sound effects, stock clips and logos you add are your responsibility: check their licenses.
- Whisper captions are optional and need a model file you download yourself. It is not bundled.
- Provided as is, with no warranty and no guaranteed support.

## কাস্টম ভিডিও বা ব্র্যান্ড কিট লাগবে? (Need a custom video or brand kit?)

[Mastermind Creative Network Facebook পেজে](https://www.facebook.com/mastermindcreativenetwork/) মেসেজ করুন।

Message [Mastermind Creative Network on Facebook](https://www.facebook.com/mastermindcreativenetwork/).
