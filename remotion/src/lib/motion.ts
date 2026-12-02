import { Easing, interpolate, spring, type SpringConfig } from "remotion";
import type { Personality } from "./brand";

/** Spring presets per brand personality. */
export const SPRINGS: Record<Personality, Partial<SpringConfig>> = {
  calm: { damping: 200, stiffness: 80, mass: 1 },
  confident: { damping: 18, stiffness: 120, mass: 0.9 },
  energetic: { damping: 12, stiffness: 180, mass: 0.7 },
};

export const EASE = {
  out: Easing.bezier(0.16, 1, 0.3, 1),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  in: Easing.bezier(0.7, 0, 0.84, 0),
};

/** 0→1 entrance progress for an element that starts at `delay` frames. */
export const enter = (
  frame: number,
  fps: number,
  delay: number,
  personality: Personality,
  durationInFrames?: number,
): number =>
  spring({ frame: frame - delay, fps, config: SPRINGS[personality], durationInFrames });

/** 1 before `start`, easing to 0 over `duration` frames. */
export const exit = (frame: number, start: number, duration = 12): number =>
  interpolate(frame, [start, start + duration], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: EASE.in,
  });

/** Eased 0→1 over [from, to], clamped. */
export const progress = (frame: number, from: number, to: number, easing = EASE.out): number =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });
