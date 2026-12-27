/** The whole number under a touch at `x`, counted from the reading side. */
export function sliderValue(p: {
  x: number;
  width: number;
  min: number;
  max: number;
  rtl: boolean;
}): number {
  if (p.width <= 0) return p.min;
  const share = Math.min(1, Math.max(0, p.x / p.width));
  return Math.round(p.min + (p.rtl ? 1 - share : share) * (p.max - p.min));
}

/** How much of the track is filled, 0 to 100. */
export function sliderPercent(value: number, min: number, max: number): number {
  return max > min ? ((value - min) / (max - min)) * 100 : 0;
}
