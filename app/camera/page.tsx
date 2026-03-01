"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Navbar from "../components/Navbar";

type Detection = {
  bbox: [number, number, number, number];
  class: string;
  score: number;
};

const ANOMALY_CONFIDENCE = 0.65;
const CONSECUTIVE_ANOMALY_FRAMES = 3;
const DETECTION_INTERVAL_MS = 500;

export default function CameraPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [anomalies, setAnomalies] = useState<Detection[]>([]);
  const [consecutiveAnomalyCount, setConsecutiveAnomalyCount] = useState(0);
  const [showAlertBanner, setShowAlertBanner] = useState(false);
  const [alertLabel, setAlertLabel] = useState("");
  const [anomalyCountSession, setAnomalyCountSession] = useState(0);
  const [fps, setFps] = useState(0);
  const [reporting, setReporting] = useState(false);
  const modelRef = useRef<{ detect: (img: HTMLVideoElement | HTMLCanvasElement) => Promise<Detection[]> } | null>(null);
  const lastDetectionTimeRef = useRef(0);
  const frameCountRef = useRef(0);
  const fpsIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const rafRef = useRef<number>(0);
  const hasTriggeredForCurrentAnomalyRef = useRef(false);

  const drawOverlay = useCallback(() => {
    const video = videoRef.current;
    const canvas = overlayRef.current;
    if (!video || !canvas || video.readyState < 2) {
      rafRef.current = requestAnimationFrame(drawOverlay);
      return;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      rafRef.current = requestAnimationFrame(drawOverlay);
      return;
    }
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const dets = detections;
    const w = canvas.width;
    const h = canvas.height;
    const centerThirdLeft = w / 3;
    const centerThirdRight = (2 * w) / 3;
    dets.forEach((d) => {
      const [x, y, width, height] = d.bbox;
      const centerX = x + width / 2;
      const isAnomaly = centerX >= centerThirdLeft && centerX <= centerThirdRight && d.score > ANOMALY_CONFIDENCE;
      ctx.strokeStyle = isAnomaly ? "#dc2626" : "#2C6E49";
      ctx.lineWidth = isAnomaly ? 4 : 2;
      ctx.strokeRect(x, y, width, height);
      const label = `${d.class} ${(d.score * 100).toFixed(0)}%`;
      ctx.font = "14px system-ui, sans-serif";
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = isAnomaly ? "rgba(220, 38, 38, 0.9)" : "rgba(44, 110, 73, 0.9)";
      ctx.fillRect(x, y - 20, tw + 8, 20);
      ctx.fillStyle = "#fff";
      ctx.fillText(label, x + 4, y - 6);
    });
    frameCountRef.current += 1;
    rafRef.current = requestAnimationFrame(drawOverlay);
  }, [detections]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cocoSsd = await import("@tensorflow-models/coco-ssd");
        const model = await cocoSsd.load();
        if (!cancelled) modelRef.current = model;
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load model");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = stream;
    video.play().catch(() => {});
  }, []);

  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;
    const runDetection = async () => {
      const video = videoRef.current;
      const model = modelRef.current;
      if (!video || !model || video.readyState < 2) return;
      try {
        const predictions = await model.detect(video) as Detection[];
        setDetections(predictions);
        const w = video.videoWidth;
        const centerThirdLeft = w / 3;
        const centerThirdRight = (2 * w) / 3;
        const anomalyList = predictions.filter((d) => {
          const centerX = d.bbox[0] + d.bbox[2] / 2;
          return centerX >= centerThirdLeft && centerX <= centerThirdRight && d.score > ANOMALY_CONFIDENCE;
        });
        setAnomalies(anomalyList);
        if (anomalyList.length > 0) {
          setConsecutiveAnomalyCount((c) => {
            const next = c + 1;
            if (next >= CONSECUTIVE_ANOMALY_FRAMES && !hasTriggeredForCurrentAnomalyRef.current) {
              hasTriggeredForCurrentAnomalyRef.current = true;
              const top = anomalyList[0];
              setAlertLabel(top.class);
              setShowAlertBanner(true);
              setAnomalyCountSession((n) => n + 1);
              if (typeof navigator !== "undefined" && navigator.vibrate) {
                navigator.vibrate([200, 100, 200]);
              }
              return next;
            }
            return next;
          });
        } else {
          hasTriggeredForCurrentAnomalyRef.current = false;
          setConsecutiveAnomalyCount(0);
        }
      } catch {
        setDetections([]);
        setAnomalies([]);
      }
    };
    intervalId = setInterval(runDetection, DETECTION_INTERVAL_MS);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if (anomalies.length === 0) setConsecutiveAnomalyCount(0);
  }, [anomalies.length]);

  useEffect(() => {
    drawOverlay();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [drawOverlay]);

  useEffect(() => {
    fpsIntervalRef.current = setInterval(() => {
      setFps(frameCountRef.current);
      frameCountRef.current = 0;
    }, 1000);
    return () => {
      if (fpsIntervalRef.current) clearInterval(fpsIntervalRef.current);
    };
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
        setError(null);
      })
      .catch((e) => setError(e.message || "Camera access denied"));
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  async function handleReportThis() {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;
    setReporting(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context");
      ctx.drawImage(video, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("Capture failed");
      const base64 = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve((r.result as string).split(",")[1] ?? "");
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
      let lat = 47.6062;
      let lng = -122.3321;
      if (navigator.geolocation) {
        const pos = await new Promise<GeolocationPosition | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { timeout: 3000 });
        });
        if (pos) {
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        }
      }
      const classifyRes = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
      });
      let classifyResult: unknown = null;
      if (classifyRes.ok) classifyResult = await classifyRes.json();
      sessionStorage.setItem(
        "reportPrefill",
        JSON.stringify({ lat, lng, photoBase64: base64, classifyResult })
      );
      window.location.href = "/report?prefill=1";
    } catch {
      setError("Failed to capture or redirect");
    } finally {
      setReporting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#e8ebe9]">
      <Navbar />
      <main className="pt-14 flex flex-col items-center justify-center min-h-[calc(100vh-3.5rem)] p-4">
        <h1 className="text-xl font-bold text-[#2C6E49] mb-4">Live Scan</h1>
        {error && (
          <p className="text-red-400 mb-4" role="alert">
            {error}
          </p>
        )}
        <div className="relative rounded-lg overflow-hidden bg-black max-w-full">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="block w-full max-h-[70vh] object-contain"
          />
          <canvas
            ref={overlayRef}
            className="absolute top-0 left-0 w-full h-full pointer-events-none"
            style={{ objectFit: "contain" }}
          />
          <div className="absolute top-2 left-2 z-10 rounded bg-black/70 px-2 py-1 text-xs text-white">
            FPS: {fps}
          </div>
          <div className="absolute top-2 right-2 z-10 rounded bg-black/70 px-2 py-1 text-xs text-white">
            Anomalies: {anomalyCountSession}
          </div>
        </div>
        {showAlertBanner && (
          <div
            className="mt-4 w-full max-w-md rounded-lg border-2 border-red-500 bg-red-900/95 px-4 py-3 text-center font-semibold text-white animate-pulse"
            role="alert"
          >
            Anomaly detected: {alertLabel} blocking path
          </div>
        )}
        {showAlertBanner && (
          <button
            type="button"
            onClick={() => setShowAlertBanner(false)}
            className="mt-2 text-sm text-zinc-400 hover:text-white"
          >
            Dismiss alert
          </button>
        )}
        <button
          type="button"
          onClick={handleReportThis}
          disabled={reporting}
          className="mt-4 px-6 py-3 rounded-lg bg-[#2C6E49] text-white font-medium hover:bg-[#3d8b5c] disabled:opacity-50"
        >
          {reporting ? "Capturing…" : "Report This"}
        </button>
      </main>
    </div>
  );
}
