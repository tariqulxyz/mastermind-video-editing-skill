#!/usr/bin/env python3
"""Find hard cuts (jump cuts) in a video so you can hide each one.

Usage:
    python detect_cuts.py video.mp4                 # table of cut times and frames
    python detect_cuts.py video.mp4 --threshold 0.25
    python detect_cuts.py video.mp4 --json

Needs only Python 3 and FFmpeg/ffprobe on PATH. Nothing is written to disk.
A jump cut in talking-head footage should be covered by a framing move, a punch-in of
15% or more, or a graphic that lands on it (see docs/talking-head.md).
"""
import argparse
import json
import re
import subprocess
import sys


def video_fps(path):
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
         "stream=r_frame_rate", "-of", "default=nw=1:nk=1", path],
        capture_output=True, text=True, check=True).stdout.strip()
    num, _, den = out.partition("/")
    return float(num) / float(den or 1)


def detect(path, threshold=0.3):
    """Return a sorted list of cut times in seconds."""
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-an",
         "-vf", f"select='gt(scene,{threshold})',showinfo", "-f", "null", "-"],
        capture_output=True, text=True)
    if proc.returncode != 0:
        raise SystemExit(f"ffmpeg failed:\n{proc.stderr[-800:]}")
    return sorted(float(m) for m in re.findall(r"pts_time:([0-9.]+)", proc.stderr))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video")
    ap.add_argument("--threshold", type=float, default=0.3,
                    help="scene-change score 0-1; lower finds more cuts (default 0.3)")
    ap.add_argument("--json", action="store_true", help="print JSON instead of a table")
    a = ap.parse_args()

    fps = video_fps(a.video)
    cuts = [{"time": round(t, 3), "frame": round(t * fps)} for t in detect(a.video, a.threshold)]
    if a.json:
        print(json.dumps({"fps": fps, "threshold": a.threshold, "cuts": cuts}, indent=2))
        return
    print(f"{len(cuts)} cut(s) at {fps:g} fps (threshold {a.threshold})")
    for c in cuts:
        print(f"  {c['time']:>8.3f}s   frame {c['frame']}")
    if not cuts:
        print("  none found; lower --threshold if you expect jump cuts")


if __name__ == "__main__":
    sys.exit(main())
