export const VIDEO_SPEEDS = [1, 1.25, 1.5, 1.75, 2];

export const videoSpeed = (rate: number, fallback: 1 | 2 = 1) =>
  VIDEO_SPEEDS.includes(rate) ? rate : fallback;
