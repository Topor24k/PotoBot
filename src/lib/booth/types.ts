export type TimerSeconds = 5 | 7 | 10;
export const TIMER_OPTIONS: TimerSeconds[] = [5, 7, 10];

export type Facing = "user" | "environment";

export type Shot = {
  id: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  takenAt: number;
};

export type BoothSettings = {
  timer: TimerSeconds;
  facing: Facing;
  mirror: boolean;
  sound: boolean;
};

/** The finished, framed photo. */
export type FinalPhoto = {
  blob: Blob;
  url: string;
  fileName: string;
  createdAt: number;
};
