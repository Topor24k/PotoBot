"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Facing } from "@/lib/booth/types";

export type CameraStatus = "idle" | "requesting" | "ready" | "denied" | "notfound" | "insecure" | "busy" | "error";

export function cameraErrorMessage(status: CameraStatus): { title: string; body: string } | null {
  switch (status) {
    case "denied":
      return {
        title: "Camera access is blocked",
        body: "Allow camera access in your browser's address bar or site settings, then tap Try again.",
      };
    case "notfound":
      return { title: "No camera found", body: "Open BenbyBooth on a phone or tablet with a camera." };
    case "insecure":
      return {
        title: "Camera needs a secure connection",
        body: "Open BenbyBooth over https:// so your browser allows the camera.",
      };
    case "busy":
      return { title: "Camera is in use", body: "Close other apps or tabs using the camera, then tap Try again." };
    case "error":
      return { title: "Camera didn't start", body: "Something went wrong starting the camera. Tap Try again." };
    default:
      return null;
  }
}

type ZoomRange = { min: number; max: number; step: number };
type Lens = "main" | "ultra";

/** A lens / zoom chip. `lens: "ultra"` switches to the ultra-wide camera; otherwise `zoom` is applied on the main lens. */
export type ZoomStop = { key: string; label: string; ariaLabel: string; active: boolean; lens: "main" | "ultra"; zoom: number };

const ULTRA_WIDE_RE = /ultra[\s-]?wide/i;
/** Photos are saved at most this many pixels wide (the biggest frame spot is ~860px). */
const MAX_PHOTO_SIDE = 1280;

function fmtZoom(v: number) {
  return v < 1 ? `.${Math.round(v * 10)}` : `${Number.isInteger(v) ? v : v.toFixed(1)}`;
}

export function useCamera({ facing }: { facing: Facing }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [videoCount, setVideoCount] = useState(0);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const [zoomRange, setZoomRange] = useState<ZoomRange | null>(null);
  const [zoom, setZoomValue] = useState(1);
  const [ultraWideId, setUltraWideId] = useState<string | null>(null);
  // The lens choice belongs to one facing; flipping the camera returns to the main lens.
  const [lensState, setLensState] = useState<{ facing: Facing; lens: Lens }>({ facing, lens: "main" });
  const lens: Lens = lensState.facing === facing && facing === "environment" && ultraWideId ? lensState.lens : "main";
  const pendingZoom = useRef<number | null>(null);
  const ultraIdRef = useRef<string | null>(null);
  const reqId = useRef(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
  }, []);

  const applyZoom = useCallback(async (value: number) => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ zoom: value } as MediaTrackConstraintSet] });
      setZoomValue(value);
    } catch {
      /* zoom not supported on this camera */
    }
  }, []);

  const start = useCallback(async () => {
    const id = ++reqId.current;
    if (typeof window === "undefined") return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus("insecure");
      return;
    }
    setStatus("requesting");
    streamRef.current?.getTracks().forEach((t) => t.stop());
    // 4:3 is the full sensor on phones: 16:9 modes crop it and look "zoomed in".
    // resizeMode "none" keeps the browser from cropping a native mode to fit.
    const video: MediaTrackConstraints & { resizeMode?: ConstrainDOMString } = {
      ...(lens === "ultra" && ultraIdRef.current ? { deviceId: { exact: ultraIdRef.current } } : { facingMode: { ideal: facing } }),
      aspectRatio: { ideal: 4 / 3 },
      width: { ideal: 1920 },
      frameRate: { ideal: 30, max: 30 },
      resizeMode: { ideal: "none" },
    };
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video, audio: false });
      if (id !== reqId.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = s;
      setStream(s);
      const track = s.getVideoTracks()[0];
      track?.addEventListener("ended", () => {
        if (streamRef.current === s) setStatus("busy");
      });
      const caps = (track?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { zoom?: ZoomRange };
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        setZoomRange({ min: caps.zoom.min, max: caps.zoom.max, step: caps.zoom.step || 0.1 });
        setZoomValue((track.getSettings() as { zoom?: number }).zoom ?? Math.max(1, caps.zoom.min));
      } else setZoomRange(null);

      const v = videoRef.current;
      if (v) {
        v.srcObject = s;
        v.muted = true;
        await v.play().catch(() => undefined);
      }
      setStatus("ready");
      if (pendingZoom.current !== null) {
        const z = pendingZoom.current;
        pendingZoom.current = null;
        void applyZoom(z);
      }
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => {
          const cams = list.filter((d) => d.kind === "videoinput");
          setVideoCount(cams.length);
          ultraIdRef.current = cams.find((d) => ULTRA_WIDE_RE.test(d.label))?.deviceId ?? null;
          setUltraWideId(ultraIdRef.current);
        })
        .catch(() => undefined);
    } catch (err) {
      if (id !== reqId.current) return;
      const name = (err as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") setStatus("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setStatus("notfound");
      else if (name === "NotReadableError" || name === "AbortError") setStatus("busy");
      else setStatus("error");
    }
  }, [facing, lens, applyZoom]);

  useEffect(() => {
    // starting the camera is syncing with an external system
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [start]);

  useEffect(() => () => stop(), [stop]);

  // Phones stop the camera in the background: restart it when the page is visible again.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const track = streamRef.current?.getVideoTracks()[0];
      if (track && track.readyState === "ended") void start();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [start]);

  // re-attach when the <video> element remounts
  const attach = useCallback((el: HTMLVideoElement | null) => {
    videoRef.current = el;
    if (el && streamRef.current && el.srcObject !== streamRef.current) {
      el.srcObject = streamRef.current;
      el.muted = true;
      void el.play().catch(() => undefined);
    }
    if (el) {
      const onMeta = () => setDims({ w: el.videoWidth, h: el.videoHeight });
      el.addEventListener("loadedmetadata", onMeta);
      el.addEventListener("resize", onMeta);
    }
  }, []);

  /**
   * Grab a square (1:1) photo from the middle of the live video: the same part
   * the square viewfinder shows.
   */
  const capture = useCallback(async (mirror: boolean) => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) throw new Error("Camera not ready");
    const side = Math.min(v.videoWidth, v.videoHeight);
    const out = Math.min(side, MAX_PHOTO_SIDE);
    const canvas = document.createElement("canvas");
    canvas.width = out;
    canvas.height = out;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    if (mirror) {
      ctx.translate(out, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, out, out);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Capture failed"))), "image/jpeg", 0.92),
    );
    canvas.width = canvas.height = 0;
    return { blob, width: out, height: out };
  }, []);

  /** Lens / zoom chips like a phone camera app (.5, 1×, 2). Empty when there's nothing to choose. */
  const zoomStops = useMemo<ZoomStop[]>(() => {
    const stops: ZoomStop[] = [];
    const near = (a: number, b: number) => Math.abs(a - b) < 0.05;
    if (facing === "environment" && ultraWideId) {
      stops.push({ key: "ultra", label: ".5", ariaLabel: "Ultra wide lens (0.5×)", active: lens === "ultra", lens: "ultra", zoom: 1 });
    } else if (zoomRange && zoomRange.min < 0.95) {
      const v = zoomRange.min;
      stops.push({ key: "min", label: fmtZoom(v), ariaLabel: `Zoom out to ${v.toFixed(1)}×`, active: near(zoom, v), lens: "main", zoom: v });
    }
    const base = zoomRange ? Math.max(1, zoomRange.min) : 1;
    stops.push({
      key: "1",
      label: `${fmtZoom(base)}×`,
      ariaLabel: `Zoom ${base}×`,
      active: lens === "main" && (!zoomRange || near(zoom, base)),
      lens: "main",
      zoom: base,
    });
    if (zoomRange && zoomRange.max >= base * 2) {
      const v = base * 2;
      stops.push({ key: "2", label: fmtZoom(v), ariaLabel: `Zoom in to ${v}×`, active: lens === "main" && near(zoom, v), lens: "main", zoom: v });
    }
    return stops.length > 1 ? stops : [];
  }, [facing, lens, ultraWideId, zoomRange, zoom]);

  /** Tap handler for a zoom chip. */
  const selectZoom = useCallback(
    (stop: ZoomStop) => {
      if (stop.lens === "ultra") return setLensState({ facing, lens: "ultra" });
      if (lens === "ultra") {
        pendingZoom.current = stop.zoom;
        setLensState({ facing, lens: "main" });
      } else void applyZoom(stop.zoom);
    },
    [lens, facing, applyZoom],
  );

  return { attach, stream, status, start, stop, capture, canSwitch: videoCount > 1, videoCount, dims, zoomStops, selectZoom };
}
