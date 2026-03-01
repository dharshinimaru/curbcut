"use client";

import { useRef, useEffect, useState } from "react";

type Props = {
  onCapture: (blob: Blob) => void;
  onCancel: () => void;
};

export default function CameraCaptureModal({ onCapture, onCancel }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((s) => {
        stream = s;
        streamRef.current = s;
        if (videoRef.current) videoRef.current.srcObject = s;
      })
      .catch((e) => setError(e.message || "Camera access denied"));
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  function handleCapture() {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || video.readyState < 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (blob) {
          stream.getTracks().forEach((t) => t.stop());
          onCapture(blob);
        }
      },
      "image/jpeg",
      0.9
    );
  }

  return (
    <div className="fixed inset-0 z-[1200] bg-black/90 flex flex-col items-center justify-center p-4">
      <p className="text-white font-medium mb-4">Take a photo of the obstacle</p>
      {error ? (
        <p className="text-red-400">{error}</p>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="max-w-full max-h-[60vh] rounded-lg bg-black"
        />
      )}
      <div className="flex gap-4 mt-4">
        <button
          type="button"
          onClick={handleCapture}
          disabled={!!error}
          className="px-6 py-3 rounded-lg bg-[#2C6E49] text-white font-medium disabled:opacity-50"
        >
          Capture photo
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-3 rounded-lg bg-zinc-600 text-white font-medium"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
