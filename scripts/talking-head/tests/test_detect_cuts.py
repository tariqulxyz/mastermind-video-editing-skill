"""Regression test for detect_cuts.py using a synthetic clip (no private media)."""
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import detect_cuts  # noqa: E402


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "FFmpeg not installed")
class DetectCutsTest(unittest.TestCase):
    def make_clip(self, path, colours):
        """One second per colour segment, 25 fps."""
        inputs = []
        for c in colours:
            inputs += ["-f", "lavfi", "-i", f"color=c={c}:s=320x240:r=25:d=1"]
        n = len(colours)
        graph = "".join(f"[{i}:v]" for i in range(n)) + f"concat=n={n}:v=1[v]"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", graph,
                        "-map", "[v]", "-pix_fmt", "yuv420p", path], check=True)

    def test_finds_one_cut_at_one_second(self):
        with tempfile.TemporaryDirectory() as d:
            clip = os.path.join(d, "two.mp4")
            self.make_clip(clip, ["red", "blue"])
            cuts = detect_cuts.detect(clip, 0.3)
            self.assertEqual(len(cuts), 1)
            self.assertAlmostEqual(cuts[0], 1.0, delta=0.05)
            self.assertAlmostEqual(detect_cuts.video_fps(clip), 25.0, places=2)

    def test_no_cut_in_single_colour(self):
        with tempfile.TemporaryDirectory() as d:
            clip = os.path.join(d, "one.mp4")
            self.make_clip(clip, ["green"])
            self.assertEqual(detect_cuts.detect(clip, 0.3), [])


if __name__ == "__main__":
    unittest.main()
