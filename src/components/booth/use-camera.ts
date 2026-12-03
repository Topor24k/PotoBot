"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
      return { title: "No camera found", body: "Connect a camera or open POTOBOT on a phone or tablet." };
    case "insecure":
      return {
        title: "Camera needs a secure connection",
        body: "Open POTOBOT over https:// (or localhost) so your browser allows the camera.",
      };
    case "busy":
      return { title: "Camera is in use", body: "Close other apps or tabs using the camera, then tap Try again." };
    case "error":
      return { title: "Camera didn't start", body: "Something went wrong starting the camera. Tap Try again." };
    default:
      return null;
  }
}

export function useCamera({ facing, audio }: { facing: Facing; audio: boolean }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("idle");
  const [videoCount, setVideoCount] = useState(0);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const reqId = useRef(0);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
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
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: audio ? { echoCancellation: true, noiseSuppression: true } : false,
      });
      if (id !== reqId.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      streamRef.current = s;
      setStream(s);
      const v = videoRef.current;
      if (v) {
        v.srcObject = s;
        v.muted = true;
        await v.play().catch(() => undefined);
      }
      setStatus("ready");
      navigator.mediaDevices
        .enumerateDevices()
        .then((list) => setVideoCount(list.filter((d) => d.kind === "videoinput").length))
        .catch(() => undefined);
    } catch (err) {
      if (id !== reqId.current) return;
      const name = (err as DOMException)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") setStatus("denied");
      else if (name === "NotFoundError" || name === "OverconstrainedError") setStatus("notfound");
      else if (name === "NotReadableError" || name === "AbortError") setStatus("busy");
      else setStatus("error");
    }
  }, [facing, audio]);

  useEffect(() => {
    // starting the camera is syncing with an external system
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void start();
  }, [start]);

  useEffect(() => () => stop(), [stop]);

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

  /** Grab a full-resolution still from the live video. */
  const capture = useCallback(async (mirror: boolean) => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) throw new Error("Camera not ready");
    const w = v.videoWidth;
    const h = v.videoHeight;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    if (mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(v, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Capture failed"))), "image/jpeg", 0.95),
    );
    canvas.width = canvas.height = 0;
    return { blob, width: w, height: h };
  }, []);

  return { attach, stream, status, start, stop, capture, canSwitch: videoCount > 1, dims };
}
