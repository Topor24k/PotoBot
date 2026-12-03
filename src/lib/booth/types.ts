export type TimerSeconds = 5 | 10 | 15;
export type CaptureMode = "auto" | "manual";
export type Facing = "user" | "environment";

export type Clip = {
  blob: Blob;
  url: string;
  mime: string;
  durationMs: number;
  /** ms from clip start to the shutter moment */
  captureOffsetMs: number;
};

export type Shot = {
  id: string;
  blob: Blob;
  url: string;
  width: number;
  height: number;
  takenAt: number;
  clip?: Clip | null;
};

export type BoothSettings = {
  count: number;
  timer: TimerSeconds;
  mode: CaptureMode;
  facing: Facing;
  mirror: boolean;
  recordReplay: boolean;
  replayAudio: boolean;
  sound: boolean;
  /** Strip layout picked in the booth (null = the default for the photo count). */
  layoutId: string | null;
};

export type SavedInfo = {
  creationId: string;
  slug: string;
  url: string;
  savedAt: number;
  visibility: "unlisted" | "private";
  /** JSON of the design at save time, to detect later edits */
  designKey: string;
};
