"use client";

import { useCallback, useRef, useState } from "react";
import type { Clip } from "@/lib/booth/types";
import { baseMime, pickRecorderMime } from "@/lib/media";

/**
 * Records short clips around each capture for Memory Replay.
 * A clip starts a few seconds before the shutter and stops shortly after,
 * so nothing is recorded between pictures.
 */
export function useClipRecorder(stream: MediaStream | null, enabled: boolean) {
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const captureAt = useRef<number | null>(null);
  const [recording, setRecording] = useState(false);

  const startClip = useCallback(() => {
    if (!enabled || !stream || recRef.current) return;
    const mime = pickRecorderMime();
    if (mime === null) return;
    try {
      const rec = new MediaRecorder(stream, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 2_500_000,
        audioBitsPerSecond: 96_000,
      });
      chunks.current = [];
      captureAt.current = null;
      rec.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      rec.start(250);
      startedAt.current = performance.now();
      recRef.current = rec;
      setRecording(true);
    } catch {
      recRef.current = null;
    }
  }, [enabled, stream]);

  const markCapture = useCallback(() => {
    if (recRef.current) captureAt.current = performance.now();
  }, []);

  /** Stops after `tailMs` and resolves with the clip (or null when not recording). */
  const finishClip = useCallback((tailMs = 700): Promise<Clip | null> => {
    const rec = recRef.current;
    if (!rec) return Promise.resolve(null);
    return new Promise((resolve) => {
      setTimeout(() => {
        rec.onstop = () => {
          const mime = rec.mimeType || "video/webm";
          const blob = new Blob(chunks.current, { type: baseMime(mime) });
          const durationMs = performance.now() - startedAt.current;
          const captureOffsetMs = (captureAt.current ?? performance.now()) - startedAt.current;
          recRef.current = null;
          setRecording(false);
          resolve(blob.size ? { blob, url: URL.createObjectURL(blob), mime, durationMs, captureOffsetMs } : null);
        };
        try {
          rec.stop();
        } catch {
          recRef.current = null;
          setRecording(false);
          resolve(null);
        }
      }, tailMs);
    });
  }, []);

  const cancelClip = useCallback(() => {
    const rec = recRef.current;
    recRef.current = null;
    setRecording(false);
    if (rec && rec.state !== "inactive") {
      rec.onstop = null;
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    }
    chunks.current = [];
  }, []);

  return { startClip, markCapture, finishClip, cancelClip, recording };
}
