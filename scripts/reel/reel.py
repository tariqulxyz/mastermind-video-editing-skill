#!/usr/bin/env python3
"""Reel pipeline: FFmpeg-first social video editing with caching, previews, beat sync, remuxed audio and QC.

No dependencies beyond Python 3 and FFmpeg. Private media, caches, transcripts and outputs live in the EDL's
work_dir (default: the EDL's folder), which must be outside any Git repository.

  python reel.py mode     edit.json            # which mode (quick/smart/premium) and why
  python reel.py run      edit.json [--preview] [--version v01] [--jobs 2]
  python reel.py ingest   edit.json            # decode sources/song once: WAV, analysis audio, motion, contact sheets
  python reel.py beats    edit.json            # multi-band beat grid of the song (cached)
  python reel.py render   edit.json [--preview]
  python reel.py mix      edit.json [--preview] [--version v01]   # audio only + remux (video is not re-encoded)
  python reel.py qc       edit.json [--preview] [--version v01]
  python reel.py transcribe edit.json [--lang bn]   # optional: whisper.cpp via FFmpeg, per source, cached
  python reel.py captions edit.json [--lang bn]     # optional: timeline SRT from the cached transcripts

EDL (JSON): see scripts/reel/README.md.
"""
import argparse, array, concurrent.futures, hashlib, json, math, os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


PRESETS = load_json(os.path.join(HERE, "presets", "grades.json"))
FONT = "C:/Windows/Fonts/arial.ttf" if os.path.exists("C:/Windows/Fonts/arial.ttf") else None
WHISPER_MODEL = os.environ.get("MVES_WHISPER_MODEL", os.path.expanduser("~/MVES-Models/whisper/ggml-small.bin"))

MODES = {
    # sharpen = cas after scaling; nudge = shift shots up to +-6 frames so dance motion lands on beats;
    # slowmo = 'blend' (cheap framerate blend) or 'mci' (minterpolate, ~21x realtime: Premium only)
    "quick":   {"sharpen": False, "nudge": False, "slowmo": "blend", "x264": ("veryfast", 18)},
    "smart":   {"sharpen": True,  "nudge": True,  "slowmo": "blend", "x264": ("veryfast", 17)},
    "premium": {"sharpen": True,  "nudge": True,  "slowmo": "mci",   "x264": ("medium", 17)},
}
AUDIO_CLEAN = "highpass=f=100,lowpass=f=9000,afftdn=nr=22:nf=-40:tn=1,dialoguenhance=original=1:enhance=1.2:voice=2"


# ---------------------------------------------------------------- helpers
def run(cmd, what="ffmpeg"):
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if r.returncode:
        raise SystemExit(f"{what} failed ({r.returncode}):\n{' '.join(cmd)[:600]}\n{r.stderr[-1500:]}")
    return r

def ffesc(path):
    """Path for use inside an FFmpeg filter argument (Windows-safe)."""
    return os.path.abspath(path).replace("\\", "/").replace(":", "\\:")

def sha(obj, n=16):
    return hashlib.sha1(json.dumps(obj, sort_keys=True).encode()).hexdigest()[:n]

def file_key(path):
    st = os.stat(path)
    return sha([os.path.abspath(path), st.st_size, int(st.st_mtime)])

def git_root(path):
    p = os.path.abspath(path)
    while True:
        if os.path.isdir(os.path.join(p, ".git")):
            return p
        parent = os.path.dirname(p)
        if parent == p:
            return None
        p = parent

def read_raw(path):
    a = array.array("h")
    a.frombytes(open(path, "rb").read())
    return a

def onset_env(samples, hop):
    """Positive log-energy flux per hop, normalised to max 1."""
    e = []
    for i in range(0, len(samples) - hop, hop):
        s = 0
        for v in samples[i:i + hop]:
            s += v * v
        e.append(math.log(math.sqrt(s / hop) + 1))
    o = [0.0] + [max(0.0, e[i] - e[i - 1]) for i in range(1, len(e))]
    m = max(o) or 1.0
    return [x / m for x in o]


# ---------------------------------------------------------------- pure logic (unit-tested)
def choose_mode(edl):
    m = (edl.get("mode") or "auto").lower()
    if m in MODES:
        return m, ["set in the EDL"]
    shots = edl.get("shots", [])
    if edl.get("graphics") or len(edl.get("formats", ["9x16"])) > 1 or edl.get("purpose") in ("ad", "brand", "client"):
        return "premium", ["graphics, several formats or commercial purpose"]
    why = []
    if edl.get("song"):
        why.append("song/beat sync")
    if edl.get("captions", {}).get("enabled"):
        why.append("captions")
    if len(shots) > 8:
        why.append(f"{len(shots)} shots")
    if any(s.get("speed", 1.0) != 1.0 for s in shots):
        why.append("speed changes")
    return ("smart", why) if why else ("quick", ["short, simple cut"])

def fit_beat_grid(on, rate, t0, t1, bpm_range=(70, 180)):
    """on: onset envelope sampled at `rate` Hz starting at time 0. Fits period and phase on [t0, t1].
    Returns (period_s, first_beat_s, grid_strength, offbeat_strength)."""
    def at(t, w=None):
        w = w or max(1, int(rate * 0.02))
        i = int(round(t * rate))
        seg = on[max(0, i - w):i + w + 1]
        return max(seg) if seg else 0.0
    i0, i1 = int(t0 * rate), min(len(on), int(t1 * rate))
    sec = on[i0:i1]
    m = sum(sec) / max(1, len(sec))
    f = [x - m for x in sec]
    lo, hi = int(rate * 60 / bpm_range[1]), int(rate * 60 / bpm_range[0])
    step = max(1, len(f) // 4000)
    coarse = max(range(lo, hi + 1), key=lambda L: sum(f[i] * f[i + L] for i in range(0, len(f) - L, step)))
    best = None
    for k in range(-30, 31):  # refine +-3 % in 0.1 % steps
        P = coarse / rate * (1 + k / 1000)
        for ph in range(int(P * rate)):
            start = t0 + ph / rate
            ts = [start + j * P for j in range(int((t1 - start) / P) + 1) if start + j * P <= t1]
            if len(ts) < 4:
                continue
            s = sum(at(t) for t in ts) / len(ts)
            if best is None or s > best[0]:
                best = (s, P, start)
    s, P, start = best
    ts = [start + j * P for j in range(int((t1 - start) / P) + 1)]
    off = sum(at(t + P / 2) for t in ts) / len(ts)
    return P, start, s, off

def timeline(shots, fps, beat=None):
    """Frame-exact shot boundaries. Shots with 'beats' (before any 'dur' shot) are placed on the beat grid with
    cumulative rounding, so cuts never drift. Returns [(start_frame, n_frames)]."""
    out, cum_beats, f = [], 0, 0
    for s in shots:
        if "beats" in s and beat:
            f0, f1 = round(cum_beats * beat * fps), round((cum_beats + s["beats"]) * beat * fps)
            cum_beats += s["beats"]
            out.append((f0, f1 - f0))
            f = f1
        else:
            n = round(s["dur"] * fps)
            out.append((f, n))
            f += n
    return out

def best_nudge(motion, start_s, n_beats, beat, speed, fps, max_frames=6):
    """Shift (frames) within +-max_frames that puts the most motion onsets on the beats of this shot."""
    def score(d):
        st = start_s + d / fps
        tot = 0.0
        for k in range(n_beats + 1):
            i = int(round((st + k * beat * speed) * fps))
            if 0 <= i < len(motion):
                tot += motion[i]
        return tot
    return max(range(-max_frames, max_frames + 1), key=lambda d: (score(d), -abs(d)))

def map_captions(segments, shots_tl, fps):
    """segments: {src: [(t0, t1, text)]} in source time. shots_tl: [(src, in_s, speed, start_frame, n_frames)].
    Returns timeline cues [(t0, t1, text)] clipped to each shot."""
    cues = []
    for src, in_s, speed, f0, n in shots_tl:
        a, b = in_s, in_s + n / fps * speed
        for t0, t1, text in segments.get(src, []):
            if t1 <= a or t0 >= b:
                continue
            s0 = f0 / fps + (max(t0, a) - a) / speed
            s1 = f0 / fps + (min(t1, b) - a) / speed
            if s1 - s0 >= 0.25:
                cues.append((round(s0, 3), round(s1, 3), text.strip()))
    return cues

SCRIPTS = {"bn": (0x0980, 0x09FF), "en": (0x0041, 0x007A)}

def script_ratio(text, lang):
    """Share of letters in the expected script. Whisper hallucinates other scripts on noisy, music-free child speech
    (seen 2026-11-26: Armenian/Korean/English fragments for Bangla audio), so low-ratio transcripts are rejected."""
    lo, hi = SCRIPTS.get(lang, (0, 0x10FFFF))
    letters = [c for c in text if c.isalpha()]
    return sum(1 for c in letters if lo <= ord(c) <= hi) / len(letters) if letters else 0.0

def srt_time(t):
    ms = int(round(t * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"

def parse_srt(text):
    segs = []
    for block in re.split(r"\n\s*\n", text.strip()):
        m = re.search(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)\s*\n(.*)", block, re.S)
        if m:
            g = list(map(int, m.groups()[:8]))
            segs.append((g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000, g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000,
                         " ".join(m.group(9).split())))
    return segs

def xcorr_lag(ref, sig, rate, max_ms=300):
    """Lag in ms that best aligns sig to ref (positive = sig is late)."""
    L = int(max_ms / 1000 * rate)
    n = min(len(ref), len(sig)) - L
    best = max(range(-L, L + 1), key=lambda d: sum(ref[i] * sig[i + d] for i in range(L, n - L)))
    return best * 1000 / rate


# ---------------------------------------------------------------- project
class Project:
    def __init__(self, edl_path, preview=False, version="v01", jobs=2):
        self.edl_path = os.path.abspath(edl_path)
        self.edl = load_json(edl_path)
        self.work = os.path.abspath(self.edl.get("work_dir") or os.path.dirname(self.edl_path))
        if git_root(self.work):
            raise SystemExit(f"work_dir {self.work} is inside a Git repository ({git_root(self.work)}). "
                             "Private media and caches must stay out of Git: set work_dir elsewhere.")
        self.cache = os.path.join(self.work, "cache")
        self.outdir = os.path.join(self.work, "out")
        for d in (self.cache, self.outdir):
            os.makedirs(d, exist_ok=True)
        self.fps = self.edl.get("fps", 30)
        self.W, self.H = self.edl.get("size", [1080, 1920])
        self.preview, self.version, self.jobs = preview, version, jobs
        self.mode, self.mode_why = choose_mode(self.edl)
        self.feat = MODES[self.mode]
        self.grade = PRESETS[self.edl.get("grade", "warm-natural")]
        self.name = self.edl.get("name", "reel")
        self.tfile = os.path.join(self.cache, "timings.json")
        self.timings = json.load(open(self.tfile)) if os.path.exists(self.tfile) else {}

    def t(self, phase, seconds):
        self.timings[phase] = round(seconds, 1)
        json.dump(self.timings, open(self.tfile, "w"), indent=1)

    # ---------- ingest (once per source; cached by size+mtime)
    def src_dir(self, sid):
        return os.path.join(self.cache, "src", file_key(self.edl["sources"][sid]))

    def ingest(self):
        t = time.time()
        for sid, path in self.edl["sources"].items():
            d = self.src_dir(sid)
            if os.path.exists(os.path.join(d, "done")):
                continue
            os.makedirs(d, exist_ok=True)
            # one decode pass: 48 kHz PCM, motion energy, contact sheet
            fc = "[0:v]scale=90:160,format=gray,tblend=all_mode=difference,signalstats," \
                 f"metadata=print:key=lavfi.signalstats.YAVG:file='{ffesc(os.path.join(d, 'motion.txt'))}'[m];"
            sheet = "fps=1/3,scale=150:-1"
            if FONT:
                sheet += f",drawtext=fontfile='{ffesc(FONT)}':text='%{{pts\\:hms}}':x=3:y=3:fontsize=13:fontcolor=yellow:box=1:boxcolor=black@0.6"
            fc += f"[0:v]{sheet},tile=13x5[s]"
            run(["ffmpeg", "-v", "error", "-y", "-i", path, "-filter_complex", fc,
                 "-map", "[m]", "-f", "null", "-", "-map", "[s]", "-frames:v", "1", os.path.join(d, "sheet.jpg"),
                 "-map", "0:a:0", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le", os.path.join(d, "audio.wav")])
            vals = [float(v) for v in re.findall(r"YAVG=([\d.]+)", open(os.path.join(d, "motion.txt")).read())]
            onsets = [0.0] + [max(0.0, vals[i] - vals[i - 1]) for i in range(1, len(vals))]
            json.dump(onsets, open(os.path.join(d, "motion.json"), "w"))
            open(os.path.join(d, "done"), "w").write(path)
        if self.edl.get("song"):
            self.song_dir()
        self.t("ingest", time.time() - t)

    def song_dir(self):
        song = self.edl["song"]
        d = os.path.join(self.cache, "song", file_key(song["path"]))
        if not os.path.exists(os.path.join(d, "song.wav")):
            os.makedirs(d, exist_ok=True)  # decode ONCE to PCM: decoding AAC inside the mix shifted music by 35 ms
            run(["ffmpeg", "-v", "error", "-y", "-i", song["path"], "-vn", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s16le",
                 os.path.join(d, "song.wav")])
            for band, af in (("lo", "lowpass=f=200"), ("mid", "bandpass=f=700:width_type=o:w=2"), ("hi", "highpass=f=1500")):
                run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(d, "song.wav"), "-af", af, "-ar", "8000", "-ac", "1",
                     "-f", "s16le", os.path.join(d, f"{band}.raw")])
        return d

    # ---------- beats
    def beats(self):
        song = self.edl["song"]
        d = self.song_dir()
        f = os.path.join(d, "beats.json")
        if os.path.exists(f):
            return json.load(open(f))
        t = time.time()
        rate = 200  # 5 ms envelope
        bands = {b: onset_env(read_raw(os.path.join(d, f"{b}.raw")), 8000 // rate) for b in ("lo", "mid", "hi")}
        n = min(len(v) for v in bands.values())
        on = [bands["lo"][i] + 0.7 * bands["mid"][i] + 0.7 * bands["hi"][i] for i in range(n)]
        dur = n / rate
        a = song.get("start", 0.0)
        sec = (max(0.0, a - 2), min(dur, a + song.get("length", 35) + 2)) if "start" in song else (0, dur)
        P, first, strength, off = fit_beat_grid(on, rate, sec[0], sec[1])
        grid = [first + k * P for k in range(int((sec[1] - first) / P) + 1)]
        lo = bands["lo"]
        def atl(t):
            i = int(round(t * rate))
            return max(lo[max(0, i - 4):i + 5] or [0])
        ph4 = max(range(4), key=lambda p: sum(atl(t) for t in grid[p::4]))
        downs = grid[ph4::4]
        res = {"period": P, "bpm": 60 / P, "first_beat": first, "downbeats": downs, "grid_strength": strength,
               "offbeat_strength": off, "section": sec}
        json.dump(res, open(f, "w"), indent=1)
        self.t("beats", time.time() - t)
        return res

    def song_start(self, b):
        """EDL start snapped to the nearest downbeat (so the first cut lands on a bar)."""
        s = self.edl["song"].get("start")
        return min(b["downbeats"], key=lambda d: abs(d - s)) if s is not None else b["downbeats"][0]

    # ---------- plan
    def plan(self):
        shots = self.edl["shots"]
        b = self.beats() if self.edl.get("song") else None
        beat = b["period"] if b else None
        tl = timeline(shots, self.fps, beat)
        plan = []
        for i, (s, (f0, n)) in enumerate(zip(shots, tl)):
            sp = s.get("speed", 1.0)
            start = s["in"]
            nudge = 0
            if beat and "beats" in s and self.feat["nudge"] and s.get("nudge", True):
                motion = json.load(open(os.path.join(self.src_dir(s["src"]), "motion.json")))
                nudge = best_nudge(motion, start, s["beats"], beat, sp, self.fps)
                start += nudge / self.fps
            plan.append({**s, "i": i, "start": round(start, 4), "nudge": nudge, "f0": f0, "n": n, "speed": sp,
                         "music": s.get("music", True), "last": i == len(shots) - 1})
        music_frames = sum(p["n"] for p in plan if p["music"]) if b else 0
        return plan, b, music_frames

    # ---------- LUT
    def lut(self):
        key = sha(self.grade["chain"])
        p = os.path.join(self.cache, "luts", f"{key}.png")
        if not os.path.exists(p):
            os.makedirs(os.path.dirname(p), exist_ok=True)  # bake through the footage's own colour path (bt709, tv)
            run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "haldclutsrc=level=8", "-frames:v", "1", "-vf",
                 f"scale=out_color_matrix=bt709:out_range=tv,format=yuv444p,{self.grade['chain']},"
                 "scale=in_color_matrix=bt709:in_range=tv,format=rgb24", p])
        return p

    # ---------- render (incremental, per shot)
    def profile(self):
        if self.preview:
            return {"w": self.W // 2, "h": self.H // 2, "enc": "preview"}
        return {"w": self.W, "h": self.H, "enc": self.feat["x264"]}

    def shot_job(self, p, prof, lut):
        src = self.edl["sources"][p["src"]]
        z, cx, cy = p.get("zoom", 1.0), p.get("cx", 0.5), p.get("cy", 0.5)
        w = int(round(self.W / z / 2)) * 2
        h = int(round(self.H / z / 2)) * 2
        x = min(max(int(cx * self.W - w / 2), 0), self.W - w)
        y = min(max(int(cy * self.H - h / 2), 0), self.H - h)
        v = f"{self.grade['denoise']},crop={w}:{h}:{x}:{y},scale={prof['w']}:{prof['h']}:flags=lanczos"
        if p["speed"] != 1.0:
            sm = (f"minterpolate=fps={self.fps}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1"
                  if self.feat["slowmo"] == "mci" else f"framerate=fps={self.fps}")
            v = f"setpts=PTS/{p['speed']},{sm},{v}"
        v += ",scale=in_color_matrix=bt709:in_range=tv,format=rgb24[g];[g][1:v]haldclut=interp=tetrahedral," \
             "scale=out_color_matrix=bt709:out_range=tv"
        if self.feat["sharpen"] and not self.preview:
            v += f",format=yuv444p,{self.grade['sharpen']}"
        dur = p["n"] / self.fps
        if p["last"] and self.edl.get("fade_out", 0.6):
            fo = self.edl.get("fade_out", 0.6)
            v += f",fade=t=out:st={dur - fo:.3f}:d={fo}"
        v = f"[0:v]{v},fps={self.fps},format=yuv420p[v]"
        if prof["enc"] == "preview":
            enc = ["-c:v", "h264_qsv", "-global_quality", "25", "-preset", "veryfast"] if self.qsv() else \
                  ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "23"]
        else:
            enc = ["-c:v", "libx264", "-preset", prof["enc"][0], "-crf", str(prof["enc"][1]), "-profile:v", "high",
                   "-level", "4.1", "-g", str(self.fps * 2), "-maxrate", "14M", "-bufsize", "14M",
                   "-x264-params", "vbv-init=0.3"]  # social-friendly size; low vbv-init stops per-shot start bursts
        # cache key = exactly what produces the pixels and the bitstream (source, timing, filter graph, LUT, encoder)
        key = sha([file_key(src), p["start"], p["n"], p["speed"], v, enc, os.path.basename(lut), 4])
        out = os.path.join(self.cache, "shots", f"{key}.mp4")
        if os.path.exists(out):
            return out, False
        os.makedirs(os.path.dirname(out), exist_ok=True)
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{p['start']:.3f}", "-t", f"{dur * p['speed'] + 0.5:.3f}", "-i", src,
             "-i", lut, "-filter_complex", v, "-map", "[v]", "-frames:v", str(p["n"]), "-an", *enc, "-pix_fmt", "yuv420p",
             "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", out])
        return out, True

    def qsv(self):
        f = os.path.join(self.cache, "qsv.json")
        if not os.path.exists(f):
            r = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=256x256:d=0.2", "-c:v", "h264_qsv",
                                "-f", "null", "-"], capture_output=True)
            json.dump({"ok": r.returncode == 0}, open(f, "w"))
        return json.load(open(f))["ok"]

    def render(self):
        t = time.time()
        plan, b, _ = self.plan()
        prof, lut = self.profile(), self.lut()
        with concurrent.futures.ThreadPoolExecutor(self.jobs) as ex:
            res = list(ex.map(lambda p: self.shot_job(p, prof, lut), plan))
        files = [r[0] for r in res]
        rendered = sum(1 for r in res if r[1])
        vkey = sha(files)
        video = os.path.join(self.cache, f"video_{'preview' if self.preview else 'final'}_{vkey}.mp4")
        if not os.path.exists(video):
            lst = os.path.join(self.cache, f"concat_{vkey}.txt")
            open(lst, "w").writelines(f"file '{f.replace(os.sep, '/')}'\n" for f in files)
            run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", video])
        self.t(f"render_{'preview' if self.preview else 'final'}", time.time() - t)
        self.t(f"render_shots_rendered_{'preview' if self.preview else 'final'}", rendered)
        return video, plan, b

    # ---------- audio (separate from video; remuxed)
    def mix(self, video, plan, b, music_frames):
        t = time.time()
        parts = []
        for p in plan:
            src = self.src_dir(p["src"])
            gain = p.get("gain", 2.5 if p["music"] else 6.0)
            af = AUDIO_CLEAN + ("" if p["music"] else ",afftdn=nr=12:nf=-45:tn=1")
            if p["speed"] != 1.0:
                af += f",atempo={p['speed']}"
            dur = p["n"] / self.fps
            af += f",volume={gain},atrim=duration={dur:.4f},afade=t=in:d=0.02,afade=t=out:st={dur - 0.03:.4f}:d=0.03"
            key = sha([src, p["start"], p["n"], p["speed"], af])
            out = os.path.join(self.cache, "audio_shots", f"{key}.wav")
            if not os.path.exists(out):
                os.makedirs(os.path.dirname(out), exist_ok=True)
                run(["ffmpeg", "-v", "error", "-y", "-ss", f"{p['start']:.4f}", "-t", f"{dur * p['speed'] + 0.3:.4f}",
                     "-i", os.path.join(src, "audio.wav"), "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", out])
            parts.append(out)
        total = sum(p["n"] for p in plan) / self.fps
        lst = os.path.join(self.cache, "audio_concat.txt")
        open(lst, "w").writelines(f"file '{f.replace(os.sep, '/')}'\n" for f in parts)
        loud = self.edl.get("loudness", -14)
        mixwav = os.path.join(self.cache, f"mix_{sha([parts, self.edl.get('song'), loud])}.wav")
        if not os.path.exists(mixwav):
            if b:
                L = music_frames / self.fps
                s0 = self.song_start(b)
                fc = (f"[1:a]atrim=start={s0:.4f}:duration={L + 2:.3f},asetpts=PTS-STARTPTS,volume={self.edl['song'].get('volume', 0.8)},"
                      f"afade=t=out:st={L - 0.15:.3f}:d=1.9,apad=whole_dur={total:.3f}[m];"
                      f"[0:a][m]amix=inputs=2:normalize=0:duration=first,alimiter=limit=0.89:level=false:latency=1,"
                      f"loudnorm=I={loud}:TP=-1.5:LRA=9,afade=t=out:st={total - 0.5:.3f}:d=0.5[a]")
                ins = ["-f", "concat", "-safe", "0", "-i", lst, "-i", os.path.join(self.song_dir(), "song.wav")]
            else:
                fc = f"[0:a]alimiter=limit=0.89:level=false:latency=1,loudnorm=I={loud}:TP=-1.5:LRA=9,afade=t=out:st={total - 0.5:.3f}:d=0.5[a]"
                ins = ["-f", "concat", "-safe", "0", "-i", lst]
            run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", fc, "-map", "[a]", "-t", f"{total:.3f}",
                 "-ar", "48000", "-c:a", "pcm_s16le", mixwav])
        out = self.out_path()
        cmd = ["ffmpeg", "-v", "error", "-y", "-i", video, "-i", mixwav]
        srt = os.path.join(self.outdir, f"{self.name}_{self.version}.srt")
        cap = self.edl.get("captions", {})
        if cap.get("enabled") and cap.get("mux") and os.path.exists(srt):
            cmd += ["-i", srt, "-map", "2:s", "-c:s", "mov_text", "-metadata:s:s:0", f"language={cap.get('lang3', 'ben')}"]
        cmd += ["-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k" if not self.preview else "128k",
                "-movflags", "+faststart", "-t", f"{total:.3f}", out]
        run(cmd)
        self.t(f"mix_remux_{'preview' if self.preview else 'final'}", time.time() - t)
        return out

    def out_path(self):
        return os.path.join(self.outdir, f"{self.name}_{self.version}{'_preview540' if self.preview else ''}.mp4")

    # ---------- QC
    def qc(self, plan=None, b=None, music_frames=0):
        t = time.time()
        if plan is None:
            plan, b, music_frames = self.plan()
        out = self.out_path()
        rep = {"file": out, "mode": self.mode}
        pr = json.loads(run(["ffprobe", "-v", "error", "-show_entries",
                             "stream=codec_name,profile,width,height,r_frame_rate,nb_frames,pix_fmt,sample_rate,channels:format=duration,size,bit_rate",
                             "-of", "json", out], "ffprobe").stdout)
        rep["probe"] = pr
        er = run(["ffmpeg", "-hide_banner", "-nostats", "-i", out, "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
        summ = er[er.rfind("Summary:"):]
        rep["lufs"] = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summ).group(1))
        rep["true_peak"] = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summ).group(1))
        # one low-res decode pass: black/freeze detection (stderr) and scene cuts (stdout)
        one = run(["ffmpeg", "-hide_banner", "-nostats", "-i", out, "-vf",
                   "scale=180:320,blackdetect=d=0.3:pix_th=0.08,freezedetect=n=0.003:d=0.8,"
                   "select='gt(scene,0.25)',metadata=print:file=-", "-an", "-f", "null", "-"])
        dt, sc = one.stderr, one.stdout
        fade = self.edl.get("fade_out", 0.6)
        total = sum(p["n"] for p in plan) / self.fps
        blacks = [float(x) for x in re.findall(r"black_start:([\d.]+)", dt)]
        rep["black_segments"] = [x for x in blacks if x < total - fade - 0.4]
        rep["freeze_segments"] = len(re.findall(r"freeze_start", dt))
        # cuts: expected vs detected (scene change on a small proxy)
        det = [float(x) for x in re.findall(r"pts_time:([\d.]+)", sc)]
        exp = [p["f0"] / self.fps for p in plan[1:]]
        errs = [min((abs(d - e) for d in det), default=9) * 1000 for e in exp]
        rep["cuts"] = {"expected": len(exp), "within_1_frame": sum(1 for e in errs if e <= 1000 / self.fps + 1),
                       "max_err_ms": round(max(errs), 1) if errs else 0,
                       "note": "same-camera cuts with similar framing may not register as scene changes"}
        if b:  # music offset: output vs song (both PCM onsets)
            L = min(20.0, music_frames / self.fps - 1)
            s0 = self.song_start(b)
            ref_raw = os.path.join(self.cache, "qc_ref.raw")
            sig_raw = os.path.join(self.cache, "qc_sig.raw")
            run(["ffmpeg", "-v", "error", "-y", "-ss", f"{s0:.4f}", "-t", f"{L:.3f}", "-i",
                 os.path.join(self.song_dir(), "song.wav"), "-ac", "1", "-ar", "8000", "-f", "s16le", ref_raw])
            run(["ffmpeg", "-v", "error", "-y", "-t", f"{L:.3f}", "-i", out, "-vn", "-ac", "1", "-ar", "8000", "-f", "s16le", sig_raw])
            rep["music_offset_ms"] = xcorr_lag(onset_env(read_raw(ref_raw), 40), onset_env(read_raw(sig_raw), 40), 200)
            rep["beat_grid"] = {"bpm": round(b["bpm"], 2), "grid_strength": round(b["grid_strength"], 3),
                                "offbeat_strength": round(b["offbeat_strength"], 3)}
        # contact sheet: one frame per shot (middle)
        sheet = out.replace(".mp4", "_sheet.jpg")
        sel = "+".join(f"eq(n\\,{p['f0'] + p['n'] // 2})" for p in plan)
        vf = f"select='{sel}',scale=216:384"
        if FONT:
            vf += f",drawtext=fontfile='{ffesc(FONT)}':text='%{{pts\\:hms}}':x=3:y=3:fontsize=12:fontcolor=yellow:box=1:boxcolor=black@0.6"
        cols = min(8, len(plan))
        vf += f",tile={cols}x{math.ceil(len(plan) / cols)}"
        run(["ffmpeg", "-v", "error", "-y", "-i", out, "-vf", vf, "-frames:v", "1", "-fps_mode", "vfr", sheet])
        rep["sheet"] = sheet
        v = pr["streams"][0]
        target = self.edl.get("loudness", -14)
        rep["checks"] = {
            "resolution": [v["width"], v["height"]] == ([self.W // 2, self.H // 2] if self.preview else [self.W, self.H]),
            "fps": v["r_frame_rate"] == f"{self.fps}/1",
            "h264_yuv420p": v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p",
            "loudness": abs(rep["lufs"] - target) <= 1.5,
            "true_peak": rep["true_peak"] <= -1.0,
            "no_black_or_freeze": not rep["black_segments"] and rep["freeze_segments"] == 0,
            "music_sync_20ms": abs(rep.get("music_offset_ms", 0)) <= 20,
        }
        rep["pass"] = all(rep["checks"].values())
        self.t(f"qc_{'preview' if self.preview else 'final'}", time.time() - t)
        rep["timings_s"] = self.timings
        json.dump(rep, open(out.replace(".mp4", "_qc.json"), "w"), indent=1)
        return rep

    # ---------- optional speech
    def transcribe(self, lang):
        if not os.path.exists(WHISPER_MODEL):
            raise SystemExit(f"Whisper model not found: {WHISPER_MODEL} (set MVES_WHISPER_MODEL). Transcription is optional.")
        t = time.time()
        res = {}
        for sid in self.edl["sources"]:
            d = self.src_dir(sid)
            srt = os.path.join(d, f"transcript.{lang}.srt")
            if not os.path.exists(srt):
                af = (f"highpass=f=100,afftdn=nr=18:nf=-40:tn=1,aresample=16000,aformat=channel_layouts=mono,"
                      f"whisper=model='{ffesc(WHISPER_MODEL)}':language={lang}:queue=20:destination='{ffesc(srt)}':format=srt")
                run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(d, "audio.wav"), "-af", af, "-f", "null", "-"], "whisper")
            res[sid] = srt
        self.t(f"transcribe_{lang}", time.time() - t)
        return res

    def captions(self, lang):
        plan, _, _ = self.plan()
        segs, rejected = {}, {}
        for sid, path in self.transcribe(lang).items():
            text = open(path, "rb").read().decode("utf-8", "replace")  # whisper.cpp can split multi-byte characters
            ratio = script_ratio(text, lang)
            if ratio < 0.6:
                rejected[sid] = round(ratio, 2)
                continue
            segs[sid] = parse_srt(text)
        if rejected:
            print(f"transcript rejected as unreliable (share of {lang} script): {rejected}. Review audio manually.")
        cues = map_captions(segs, [(p["src"], p["start"], p["speed"], p["f0"], p["n"]) for p in plan], self.fps)
        srt = os.path.join(self.outdir, f"{self.name}_{self.version}.srt")
        with open(srt, "w", encoding="utf-8") as f:
            for i, (a, b, text) in enumerate(cues, 1):
                f.write(f"{i}\n{srt_time(a)} --> {srt_time(b)}\n{text}\n\n")
        return srt, cues


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["mode", "run", "ingest", "beats", "render", "mix", "qc", "transcribe", "captions"])
    ap.add_argument("edl")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--version", default="v01")
    ap.add_argument("--jobs", type=int, default=2)
    ap.add_argument("--lang", default="bn")
    a = ap.parse_args()
    p = Project(a.edl, a.preview, a.version, a.jobs)
    if a.cmd == "mode":
        print(json.dumps({"mode": p.mode, "why": p.mode_why, "features": p.feat}, indent=1))
    elif a.cmd == "ingest":
        p.ingest(); print("ingested; timings", p.timings)
    elif a.cmd == "beats":
        p.ingest(); print(json.dumps(p.beats(), indent=1)[:800])
    elif a.cmd == "transcribe":
        p.ingest(); print(p.transcribe(a.lang))
    elif a.cmd == "captions":
        p.ingest(); srt, cues = p.captions(a.lang); print(srt, len(cues), "cues")
    elif a.cmd in ("render", "mix", "run", "qc"):
        t0 = time.time()
        if a.cmd != "qc":
            p.ingest()
            plan, b, mf = p.plan()
            video, plan, b = p.render()
            if a.cmd in ("mix", "run"):
                if p.edl.get("captions", {}).get("enabled"):
                    p.captions(p.edl["captions"].get("lang", a.lang))
                print("OUT", p.mix(video, plan, b, mf))
            if a.cmd == "run":
                rep = p.qc(plan, b, mf)
                print(json.dumps({k: rep[k] for k in ("mode", "lufs", "true_peak", "cuts", "checks", "pass") if k in rep}, indent=1))
                if "music_offset_ms" in rep:
                    print("music offset ms:", rep["music_offset_ms"])
            p.t(f"total_{a.cmd}{'_preview' if a.preview else ''}", time.time() - t0)
        else:
            rep = p.qc()
            print(json.dumps({k: rep[k] for k in ("mode", "lufs", "true_peak", "cuts", "checks", "pass") if k in rep}, indent=1))
        print("timings (s):", json.dumps(p.timings))


if __name__ == "__main__":
    main()
