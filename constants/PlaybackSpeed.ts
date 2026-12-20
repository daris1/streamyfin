export const VIDEO_SPEEDS = [1, 1.25, 1.5, 1.75, 2];

export const videoSpeed = (rate: number) =>
  VIDEO_SPEEDS.includes(rate) ? rate : 1;
