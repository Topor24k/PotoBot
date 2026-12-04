"use client";

import { create } from "zustand";
import { defaultTakes, getFrame, MAX_TAKES, minTakes } from "./frames";
import { idbDel, idbGet, idbSet } from "./idb";
import type { BoothSettings, FinalPhoto, Shot, TimerSeconds } from "./types";
import { TIMER_OPTIONS } from "./types";

const SETTINGS_KEY = "benbybooth:settings";
const SESSION_KEY = "session";

export const DEFAULT_SETTINGS: BoothSettings = {
  timer: 5,
  facing: "user",
  mirror: true,
  sound: true,
};

type StoredSession = {
  frameId: string | null;
  takes: number;
  shots: Omit<Shot, "url">[];
  picks: (string | null)[];
  result: Omit<FinalPhoto, "url"> | null;
  uploadedId: string | null;
};

type BoothState = {
  hydrated: boolean;
  settings: BoothSettings;
  frameId: string | null;
  /** how many photos to take (the best ones go into the frame) */
  takes: number;
  shots: Shot[];
  /** shot id for each photo spot of the frame (null = empty spot) */
  picks: (string | null)[];
  result: FinalPhoto | null;
  /** Drive file id once the finished photo is in the event album ("" if Drive gave none) */
  uploadedId: string | null;

  hydrate: () => Promise<void>;
  setSettings: (patch: Partial<BoothSettings>) => void;
  chooseFrame: (id: string) => void;
  setTakes: (n: number) => void;
  /** New set of takes from the camera: fills the frame with the first ones. */
  setShots: (shots: Shot[]) => void;
  togglePick: (shotId: string) => void;
  setResult: (result: FinalPhoto | null) => void;
  markUploaded: (id: string) => void;
  /** End of the session: forget everything except settings. */
  reset: () => void;
};

export function newId(prefix: string) {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 8) : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rand}`;
}

function loadSettings(): BoothSettings {
  if (typeof localStorage === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const s = raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : DEFAULT_SETTINGS;
    if (!TIMER_OPTIONS.includes(s.timer as TimerSeconds)) s.timer = DEFAULT_SETTINGS.timer;
    return s;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function firstPicks(count: number, shots: Shot[]) {
  return Array.from({ length: count }, (_, i) => shots[i]?.id ?? null);
}

const revoke = (s: { url: string } | null | undefined) => s && URL.revokeObjectURL(s.url);

export const useBooth = create<BoothState>((set, get) => ({
  hydrated: false,
  settings: DEFAULT_SETTINGS,
  frameId: null,
  takes: 3,
  shots: [],
  picks: [],
  result: null,
  uploadedId: null,

  hydrate: async () => {
    if (get().hydrated) return;
    const settings = loadSettings();
    const stored = await idbGet<StoredSession>(SESSION_KEY);
    if (get().hydrated) return;
    if (stored && getFrame(stored.frameId)) {
      set({
        hydrated: true,
        settings,
        frameId: stored.frameId,
        takes: stored.takes,
        shots: stored.shots.map((s) => ({ ...s, url: URL.createObjectURL(s.blob) })),
        picks: stored.picks,
        result: stored.result ? { ...stored.result, url: URL.createObjectURL(stored.result.blob) } : null,
        uploadedId: stored.uploadedId,
      });
    } else {
      set({ hydrated: true, settings });
    }
  },

  setSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* private mode */
    }
  },

  chooseFrame: (id) => {
    const frame = getFrame(id);
    if (!frame) return;
    const { frameId, shots, result } = get();
    if (frameId === id) return;
    shots.forEach(revoke);
    revoke(result);
    set({ frameId: id, takes: defaultTakes(frame), shots: [], picks: [], result: null, uploadedId: null });
  },

  setTakes: (n) => {
    const frame = getFrame(get().frameId);
    if (!frame) return;
    set({ takes: Math.min(MAX_TAKES, Math.max(minTakes(frame), Math.round(n))) });
  },

  setShots: (shots) => {
    const frame = getFrame(get().frameId);
    const keep = new Set(shots.map((s) => s.id));
    get().shots.forEach((s) => !keep.has(s.id) && revoke(s));
    revoke(get().result);
    set({ shots, picks: frame ? firstPicks(frame.count, shots) : [], result: null, uploadedId: null });
  },

  togglePick: (shotId) => {
    const frame = getFrame(get().frameId);
    if (!frame) return;
    const picks = Array.from({ length: frame.count }, (_, i) => get().picks[i] ?? null);
    const at = picks.indexOf(shotId);
    if (at >= 0) picks[at] = null;
    else {
      const free = picks.indexOf(null);
      if (free < 0) return;
      picks[free] = shotId;
    }
    revoke(get().result);
    set({ picks, result: null, uploadedId: null });
  },

  setResult: (result) => {
    const prev = get().result;
    if (prev && prev !== result) revoke(prev);
    set({ result, uploadedId: null });
  },

  markUploaded: (id) => set({ uploadedId: id }),

  reset: () => {
    const { shots, result } = get();
    shots.forEach(revoke);
    revoke(result);
    set({ frameId: null, shots: [], picks: [], result: null, uploadedId: null });
    void idbDel(SESSION_KEY);
  },
}));

/* ---------- keep the session on the device (survives reloads) ---------- */
let persistTimer: ReturnType<typeof setTimeout> | null = null;
if (typeof window !== "undefined") {
  useBooth.subscribe((state, prev) => {
    if (!state.hydrated) return;
    const same =
      state.frameId === prev.frameId &&
      state.takes === prev.takes &&
      state.shots === prev.shots &&
      state.picks === prev.picks &&
      state.result === prev.result &&
      state.uploadedId === prev.uploadedId;
    if (same) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      const s = useBooth.getState();
      if (!s.frameId) return void idbDel(SESSION_KEY);
      const stored: StoredSession = {
        frameId: s.frameId,
        takes: s.takes,
        shots: s.shots.map(({ id, blob, width, height, takenAt }) => ({ id, blob, width, height, takenAt })),
        picks: s.picks,
        result: s.result ? { blob: s.result.blob, fileName: s.result.fileName, createdAt: s.result.createdAt } : null,
        uploadedId: s.uploadedId,
      };
      void idbSet(SESSION_KEY, stored);
    }, 300);
  });
}
