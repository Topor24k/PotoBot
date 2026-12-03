"use client";

import { create } from "zustand";
import { boothLayoutId, photoShape } from "@/lib/render/layouts";
import { designFromTemplate } from "@/lib/render/templates";
import type { Design, PhotoSource } from "@/lib/render/types";
import { idbDel, idbGet, idbSet } from "./idb";
import type { BoothSettings, Clip, SavedInfo, Shot } from "./types";

const SETTINGS_KEY = "potobot:booth-settings";
const SESSION_KEY = "session";

export const DEFAULT_SETTINGS: BoothSettings = {
  count: 4,
  timer: 5,
  mode: "auto",
  facing: "user",
  mirror: true,
  recordReplay: false,
  replayAudio: false,
  sound: true,
  layoutId: null,
};

type StoredClip = Omit<Clip, "url">;
type StoredShot = Omit<Shot, "url" | "clip"> & { clip?: StoredClip | null };
type StoredSession = {
  sessionId: string;
  startedAt: number | null;
  settings: BoothSettings;
  shots: StoredShot[];
  design: Design | null;
  saved: SavedInfo | null;
};

type BoothState = {
  hydrated: boolean;
  sessionId: string;
  startedAt: number | null;
  settings: BoothSettings;
  shots: Shot[];
  design: Design | null;
  saved: SavedInfo | null;
  hydrate: () => Promise<void>;
  setSettings: (patch: Partial<BoothSettings>) => void;
  startSession: () => void;
  setShots: (shots: Shot[]) => void;
  /** Store the photos from the booth. fresh = a brand-new session (resets the design). */
  commitShots: (shots: Shot[], fresh: boolean) => void;
  setDesign: (next: Design | ((d: Design) => Design)) => void;
  ensureDesign: () => Design | null;
  setSaved: (s: SavedInfo | null) => void;
  resetSession: () => void;
};

function newSessionId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadSettings(): BoothSettings {
  if (typeof localStorage === "undefined") return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    // Replay recording is consent-based: never restore it as "on".
    return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw), recordReplay: false, replayAudio: false } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function revokeShot(shot: Shot) {
  URL.revokeObjectURL(shot.url);
  if (shot.clip) URL.revokeObjectURL(shot.clip.url);
  bitmapCache.delete(shot.id);
}

export const useBooth = create<BoothState>((set, get) => ({
  hydrated: false,
  sessionId: newSessionId(),
  startedAt: null,
  settings: DEFAULT_SETTINGS,
  shots: [],
  design: null,
  saved: null,

  hydrate: async () => {
    if (get().hydrated) return;
    const settings = loadSettings();
    const stored = await idbGet<StoredSession>(SESSION_KEY);
    if (stored && stored.shots?.length && get().shots.length === 0) {
      const shots: Shot[] = stored.shots.map((s) => ({
        ...s,
        url: URL.createObjectURL(s.blob),
        clip: s.clip ? { ...s.clip, url: URL.createObjectURL(s.clip.blob) } : null,
      }));
      set({
        hydrated: true,
        settings: { ...settings, ...stored.settings, recordReplay: stored.settings.recordReplay },
        sessionId: stored.sessionId,
        startedAt: stored.startedAt,
        shots,
        design: stored.design,
        saved: stored.saved,
      });
    } else {
      set({ hydrated: true, settings: get().shots.length ? get().settings : settings });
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

  startSession: () => {
    get().shots.forEach(revokeShot);
    set({ sessionId: newSessionId(), startedAt: Date.now(), shots: [], design: null, saved: null });
  },

  setShots: (shots) => {
    const prev = get().shots;
    const keep = new Set(shots.map((s) => s.id));
    prev.forEach((s) => !keep.has(s.id) && revokeShot(s));
    const design = get().design;
    // Same number of photos (retakes): keep the design. Otherwise re-map slots.
    const nextDesign =
      !design || prev.length === shots.length
        ? design
        : designFromTemplate(design.templateId, shots.length, { ...design, slotPhotos: undefined, layoutId: undefined, adjust: {} });
    set({ shots, saved: null, design: nextDesign });
  },

  commitShots: (shots, fresh) => {
    if (!fresh) return get().setShots(shots);
    const keep = new Set(shots.map((s) => s.id));
    get().shots.forEach((s) => !keep.has(s.id) && revokeShot(s));
    set({ shots, design: null, saved: null, sessionId: newSessionId(), startedAt: shots[0]?.takenAt ?? Date.now() });
  },

  setDesign: (next) => {
    const current = get().design;
    const design = typeof next === "function" ? (current ? next(current) : null) : next;
    if (design) set({ design });
  },

  ensureDesign: () => {
    const { design, shots, settings } = get();
    if (design) return design;
    if (!shots.length) return null;
    const d = designFromTemplate("minimal", shots.length, { layoutId: boothLayoutId(shots.length, settings.layoutId, photoShape(shots)) });
    set({ design: d });
    return d;
  },

  setSaved: (saved) => set({ saved }),

  resetSession: () => {
    get().shots.forEach(revokeShot);
    set({ sessionId: newSessionId(), startedAt: null, shots: [], design: null, saved: null });
    void idbDel(SESSION_KEY);
  },
}));

/* ---------- persistence (debounced) ---------- */
let persistTimer: ReturnType<typeof setTimeout> | null = null;
if (typeof window !== "undefined") {
  useBooth.subscribe((state, prev) => {
    if (!state.hydrated) return;
    if (state.shots === prev.shots && state.design === prev.design && state.saved === prev.saved && state.settings === prev.settings) return;
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      const s = useBooth.getState();
      if (!s.shots.length) return void idbDel(SESSION_KEY);
      const stored: StoredSession = {
        sessionId: s.sessionId,
        startedAt: s.startedAt,
        settings: s.settings,
        design: s.design,
        saved: s.saved,
        shots: s.shots.map((shot) => ({
          id: shot.id,
          blob: shot.blob,
          width: shot.width,
          height: shot.height,
          takenAt: shot.takenAt,
          clip: shot.clip
            ? { blob: shot.clip.blob, mime: shot.clip.mime, durationMs: shot.clip.durationMs, captureOffsetMs: shot.clip.captureOffsetMs }
            : null,
        })),
      };
      void idbSet(SESSION_KEY, stored);
    }, 400);
  });
}

/* ---------- decoded photos for the renderer ---------- */
const bitmapCache = new Map<string, Promise<PhotoSource>>();

export function shotSource(shot: Shot): Promise<PhotoSource> {
  let p = bitmapCache.get(shot.id);
  if (!p) {
    p = (async () => {
      if (typeof createImageBitmap === "function") {
        try {
          const bmp = await createImageBitmap(shot.blob);
          return { id: shot.id, image: bmp, width: bmp.width, height: bmp.height };
        } catch {
          /* fall through to <img> */
        }
      }
      const img = new Image();
      img.src = shot.url;
      await img.decode();
      return { id: shot.id, image: img, width: img.naturalWidth, height: img.naturalHeight };
    })();
    bitmapCache.set(shot.id, p);
  }
  return p;
}
