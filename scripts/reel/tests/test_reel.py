"""Regression tests for scripts/reel/reel.py. Run: python -I -m unittest discover -s scripts/reel/tests
Synthetic data and temp folders only; no private media."""
import json, os, shutil, subprocess, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import reel  # noqa: E402

HAS_FFMPEG = shutil.which("ffmpeg") is not None


class Presets(unittest.TestCase):
    def test_no_colorbalance_preserve_lightness(self):
        # pl=1 on colorbalance overflowed bright skin into blue blotches in production
        for name, p in reel.PRESETS.items():
            if name.startswith("$"):
                continue
            for f in p["chain"].split(","):
                if f.startswith("colorbalance"):
                    self.assertNotIn("pl=1", f, name)
            self.assertTrue(p["denoise"] and p["sharpen"], name)


class Modes(unittest.TestCase):
    def test_auto_selection(self):
        self.assertEqual(reel.choose_mode({"shots": [{}] * 4})[0], "quick")
        self.assertEqual(reel.choose_mode({"shots": [{}] * 4, "song": {"path": "x"}})[0], "smart")
        self.assertEqual(reel.choose_mode({"shots": [{"speed": 0.75}]})[0], "smart")
        self.assertEqual(reel.choose_mode({"shots": [{}], "captions": {"enabled": True}})[0], "smart")
        self.assertEqual(reel.choose_mode({"shots": [{}], "graphics": True})[0], "premium")
        self.assertEqual(reel.choose_mode({"shots": [{}], "formats": ["9x16", "1x1"]})[0], "premium")
        self.assertEqual(reel.choose_mode({"shots": [{}], "song": {}, "mode": "Quick"})[0], "quick")

    def test_frame_interpolation_only_in_premium(self):
        self.assertEqual(reel.MODES["quick"]["slowmo"], "blend")
        self.assertEqual(reel.MODES["smart"]["slowmo"], "blend")
        self.assertEqual(reel.MODES["premium"]["slowmo"], "mci")


class BeatGrid(unittest.TestCase):
    def test_fits_tempo_and_phase_of_click_track(self):
        rate, period, phase = 200, 0.5, 0.23  # 120 BPM, first beat at 0.23 s
        on = [0.0] * (rate * 30)
        for k in range(60):
            i = int(round((phase + k * period) * rate))
            if i < len(on):
                on[i] = 1.0
                if k % 4 == 0 and i + 1 < len(on):
                    on[i + 1] = 0.5
        P, first, strength, off = reel.fit_beat_grid(on, rate, 0, 29)
        self.assertAlmostEqual(P, period, delta=0.003)
        self.assertAlmostEqual((first - phase) % period, 0, delta=0.011)
        self.assertGreater(strength, 3 * off)  # beats, not off-beats

    def test_timeline_has_no_drift(self):
        shots = [{"beats": 2}, {"beats": 3}, {"beats": 7}, {"dur": 4.9}]
        tl = reel.timeline(shots, 30, 0.5086)
        self.assertEqual(tl[0][0], 0)
        for k, (f0, n) in enumerate(tl[:3]):
            self.assertEqual(f0 + n, round(sum(s["beats"] for s in shots[:k + 1]) * 0.5086 * 30))
        self.assertEqual(tl[3], (tl[2][0] + tl[2][1], 147))

    def test_nudge_moves_motion_onto_beats(self):
        fps, beat = 30, 0.5
        motion = [0.0] * 300
        for k in range(8):
            motion[int(round((1.0 + 0.1 + k * beat) * fps))] = 1.0  # motion 3 frames after the nominal grid
        self.assertEqual(reel.best_nudge(motion, 1.0, 6, beat, 1.0, fps), 3)

    def test_xcorr_lag(self):
        ref = [0.0] * 2000
        for i in range(50, 1950, 97):
            ref[i] = 1.0
        late = [0.0] * 7 + ref[:-7]  # 7 samples at 200 Hz = 35 ms late
        self.assertEqual(reel.xcorr_lag(ref, late, 200), 35.0)


class Captions(unittest.TestCase):
    def test_map_to_timeline_with_speed(self):
        segs = {"A": [(10.0, 12.0, "hello"), (30.0, 31.0, "outside")]}
        cues = reel.map_captions(segs, [("A", 9.0, 0.5, 60, 120)], 30)  # 4 s on timeline, 2 s of source
        self.assertEqual(cues, [(4.0, 6.0, "hello")])

    def test_srt_roundtrip_and_script_guard(self):
        self.assertEqual(reel.srt_time(3723.456), "01:02:03,456")
        segs = reel.parse_srt("1\n00:00:01,000 --> 00:00:02,500\nআবার নাচবো\n\n2\n00:00:03,000 --> 00:00:04,000\nhi\n")
        self.assertEqual(segs[0], (1.0, 2.5, "আবার নাচবো"))
        self.assertGreater(reel.script_ratio("আবার নাচবো", "bn"), 0.9)
        self.assertLess(reel.script_ratio("Աի՚ը income 收看", "bn"), 0.1)  # hallucinated output is rejected


class Privacy(unittest.TestCase):
    def test_work_dir_inside_git_repo_is_refused(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, ".git"))
            edl = os.path.join(d, "edit.json")
            with open(edl, "w") as f:
                json.dump({"shots": [], "sources": {}}, f)
            with self.assertRaises(SystemExit):
                reel.Project(edl)


@unittest.skipUnless(HAS_FFMPEG, "ffmpeg not available")
class Remux(unittest.TestCase):
    def test_audio_only_change_keeps_video_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            v = os.path.join(d, "v.mp4")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=128x228:r=30:d=2",
                            "-c:v", "libx264", "-preset", "ultrafast", v], check=True)
            md5 = []
            for i, f in enumerate((440, 880)):
                a = os.path.join(d, f"a{i}.wav")
                o = os.path.join(d, f"o{i}.mp4")
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"sine=f={f}:d=2", a], check=True)
                subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", v, "-i", a, "-map", "0:v", "-map", "1:a",
                                "-c:v", "copy", "-c:a", "aac", "-movflags", "+faststart", o], check=True)
                md5.append(subprocess.run(["ffmpeg", "-v", "error", "-i", o, "-map", "0:v", "-c", "copy", "-f", "md5", "-"],
                                          capture_output=True, text=True, check=True).stdout)
            self.assertEqual(md5[0], md5[1])


if __name__ == "__main__":
    unittest.main()
