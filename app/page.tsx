"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Navbar from "./components/Navbar";
import Link from "next/link";
import SuddenStopBanner from "./components/SuddenStopBanner";
import CameraCaptureModal from "./components/CameraCaptureModal";
import { useWalkingMode } from "./contexts/WalkingModeContext";
import { haversineMeters } from "./lib/haversine";
import { OBSTACLE_TYPE_LABELS } from "./types";
import type { Obstacle } from "./types";

const LiveMap = dynamic(() => import("./components/LiveMap"), { ssr: false });

const HIGH_ACCEL_THRESHOLD = 1.5; // m/s²
const LOW_ACCEL_THRESHOLD = 0.5;
const LOW_ACCEL_DURATION_MS = 2000;
const NEARBY_OBSTACLE_METERS = 50;
const POSITION_UPDATE_INTERVAL_MS = 1000;
const OBSTACLE_WARNING_METERS = 30;
const OBSTACLE_CAUTION_METERS = 10;
const OBSTACLE_COUNT_RADIUS_METERS = 100;

function findNearestObstacle(
  lat: number,
  lng: number,
  obstacles: Obstacle[],
  withinMeters: number
): { obstacle: Obstacle; distanceM: number } | null {
  let nearest: { obstacle: Obstacle; distanceM: number } | null = null;
  for (const o of obstacles) {
    const d = haversineMeters(lat, lng, o.lat, o.lng);
    if (d <= withinMeters && (!nearest || d < nearest.distanceM)) {
      nearest = { obstacle: o, distanceM: d };
    }
  }
  return nearest;
}

function countObstaclesWithin(lat: number, lng: number, obstacles: Obstacle[], radiusM: number): number {
  return obstacles.filter((o) => haversineMeters(lat, lng, o.lat, o.lng) <= radiusM).length;
}

export default function HomePage() {
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const { walkingMode } = useWalkingMode();
  const [userPosition, setUserPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [trail, setTrail] = useState<[number, number][]>([]);
  const [speedMs, setSpeedMs] = useState<number>(0);
  const [distanceWalkedM, setDistanceWalkedM] = useState(0);
  const [obstaclesWithin100m, setObstaclesWithin100m] = useState(0);
  const [showSuddenStopBanner, setShowSuddenStopBanner] = useState(false);
  const [showCameraModal, setShowCameraModal] = useState(false);
  const lastPositionUpdate = useRef(0);
  const lastPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const lowAccelSinceRef = useRef<number | null>(null);
  const recentlyMovingRef = useRef(false);
  const lastAccelMagnitudeRef = useRef(0);
  const hasVibratedForObstacleRef = useRef<Set<string>>(new Set());
  const lastUpdateTimeRef = useRef<number>(0);

  useEffect(() => {
    fetch("/data/obstacles.json")
      .then((r) => r.json())
      .then(setObstacles)
      .catch(() => setObstacles([]));
  }, []);

  // Geolocation: watchPosition with enableHighAccuracy, maximumAge 1000, update every second
  useEffect(() => {
    if (!walkingMode || typeof navigator === "undefined" || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastPositionUpdate.current >= POSITION_UPDATE_INTERVAL_MS) {
          lastPositionUpdate.current = now;
          const newPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserPosition(newPos);

          const prev = lastPositionRef.current;
          const prevTime = lastUpdateTimeRef.current;
          lastPositionRef.current = newPos;
          lastUpdateTimeRef.current = now;

          if (prev) {
            const dist = haversineMeters(prev.lat, prev.lng, newPos.lat, newPos.lng);
            const elapsedSec = (now - prevTime) / 1000 || 1;
            if (elapsedSec > 0 && dist < 500) setSpeedMs(dist / elapsedSec);
            setTrail((t) => [...t, [newPos.lat, newPos.lng]]);
            setDistanceWalkedM((d) => d + dist);
          } else {
            setTrail([[newPos.lat, newPos.lng]]);
          }
        }
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 5000 }
    );
    watchIdRef.current = watchId;
    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setUserPosition(null);
      setTrail([]);
      setDistanceWalkedM(0);
      setSpeedMs(0);
      lastPositionRef.current = null;
      hasVibratedForObstacleRef.current.clear();
    };
  }, [walkingMode]);

  // DeviceMotion: sudden stop detection
  const checkSuddenStop = useCallback(() => {
    if (!walkingMode) return;
    setShowSuddenStopBanner(true);
  }, [walkingMode]);

  useEffect(() => {
    if (!walkingMode || typeof window === "undefined") return;
    const handleMotion = (e: DeviceMotionEvent) => {
      // Use acceleration (without gravity): ~0 when still, >0 when moving
      const a = e.acceleration ?? e.accelerationIncludingGravity;
      if (a == null) return;
      const ax = a.x ?? 0;
      const ay = a.y ?? 0;
      const az = a.z ?? 0;
      const magnitude = Math.sqrt(ax * ax + ay * ay + az * az);
      lastAccelMagnitudeRef.current = magnitude;
    };
    window.addEventListener("devicemotion", handleMotion);

    const interval = setInterval(() => {
      const mag = lastAccelMagnitudeRef.current;
      const now = Date.now();
      if (mag > HIGH_ACCEL_THRESHOLD) {
        recentlyMovingRef.current = true;
        lowAccelSinceRef.current = null;
      } else if (mag < LOW_ACCEL_THRESHOLD) {
        if (recentlyMovingRef.current) {
          if (lowAccelSinceRef.current == null) lowAccelSinceRef.current = now;
          else if (now - lowAccelSinceRef.current >= LOW_ACCEL_DURATION_MS) {
            recentlyMovingRef.current = false;
            lowAccelSinceRef.current = null;
            checkSuddenStop();
          }
        }
      } else {
        lowAccelSinceRef.current = null;
      }
    }, 200);

    return () => {
      window.removeEventListener("devicemotion", handleMotion);
      clearInterval(interval);
    };
  }, [walkingMode, checkSuddenStop]);

  const nearbyObstacle =
    userPosition && obstacles.length > 0
      ? findNearestObstacle(userPosition.lat, userPosition.lng, obstacles, NEARBY_OBSTACLE_METERS)
      : null;

  const nearestForWarning =
    userPosition && obstacles.length > 0
      ? findNearestObstacle(userPosition.lat, userPosition.lng, obstacles, OBSTACLE_WARNING_METERS)
      : null;
  const isWithinCaution =
    nearestForWarning !== null && nearestForWarning.distanceM <= OBSTACLE_CAUTION_METERS;

  useEffect(() => {
    if (!userPosition || obstacles.length === 0) {
      setObstaclesWithin100m(0);
      return;
    }
    setObstaclesWithin100m(countObstaclesWithin(userPosition.lat, userPosition.lng, obstacles, OBSTACLE_COUNT_RADIUS_METERS));
  }, [userPosition?.lat, userPosition?.lng, obstacles]);

  useEffect(() => {
    if (!nearestForWarning || typeof navigator === "undefined" || !navigator.vibrate) return;
    const id = nearestForWarning.obstacle.id;
    if (!hasVibratedForObstacleRef.current.has(id)) {
      hasVibratedForObstacleRef.current.add(id);
      navigator.vibrate(200);
    }
  }, [nearestForWarning?.obstacle.id]);

  function handleReportIt() {
    setShowCameraModal(true);
  }

  function handleDismissSuddenStop() {
    setShowSuddenStopBanner(false);
  }

  function handleCameraCapture(blob: Blob) {
    setShowCameraModal(false);
    setShowSuddenStopBanner(false);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string)?.split(",")[1];
      const prefill = {
        lat: userPosition?.lat ?? 0,
        lng: userPosition?.lng ?? 0,
        photoBase64: base64 ?? "",
      };
      try {
        sessionStorage.setItem("reportPrefill", JSON.stringify(prefill));
      } catch {
        // ignore
      }
      window.location.href = "/report?prefill=1";
    };
    reader.readAsDataURL(blob);
  }

  function handleCameraCancel() {
    setShowCameraModal(false);
  }

  return (
    <div className="flex flex-col h-screen bg-[#0f1419]">
      <Navbar />
      {showSuddenStopBanner && (
        <SuddenStopBanner
          onReport={handleReportIt}
          onDismiss={handleDismissSuddenStop}
          nearbyObstacle={
            nearbyObstacle
              ? {
                  label: OBSTACLE_TYPE_LABELS[nearbyObstacle.obstacle.type],
                  distanceM: nearbyObstacle.distanceM,
                }
              : undefined
          }
        />
      )}
      {showCameraModal && (
        <CameraCaptureModal onCapture={handleCameraCapture} onCancel={handleCameraCancel} />
      )}
      <div className="flex-1 pt-14 relative">
        <LiveMap
          obstacles={obstacles}
          userPosition={walkingMode ? userPosition : null}
          trail={walkingMode ? trail : []}
        />
        {walkingMode && nearestForWarning && !showSuddenStopBanner && (
          <div
            className={`absolute top-4 left-4 right-4 z-[1000] rounded-lg border p-4 shadow-lg text-sm font-medium ${
              isWithinCaution
                ? "bg-red-900/95 border-red-500 text-white"
                : "bg-amber-900/95 border-amber-500 text-white"
            }`}
          >
            {isWithinCaution ? (
              <p>CAUTION: Obstacle very close</p>
            ) : (
              <p>
                Obstacle ahead: {OBSTACLE_TYPE_LABELS[nearestForWarning.obstacle.type]} —{" "}
                {Math.round(nearestForWarning.distanceM)} meters — Severity {nearestForWarning.obstacle.severity}
              </p>
            )}
          </div>
        )}
        {walkingMode && (
          <div className="absolute bottom-20 left-4 right-20 z-[1000] rounded-lg bg-[#0f1419]/95 border border-[#2C6E49]/40 p-3 shadow-lg flex flex-wrap gap-4 text-sm text-[#e8ebe9]">
            <span>Speed: {(speedMs * 3.6).toFixed(1)} km/h</span>
            <span>Distance: {(distanceWalkedM / 1000).toFixed(2)} km</span>
            <span>Obstacles within 100 m: {obstaclesWithin100m}</span>
          </div>
        )}
        <div className="absolute bottom-4 left-4 z-[1000] rounded-lg bg-[#0f1419]/95 border border-[#2C6E49]/40 p-3 shadow-lg">
          <p className="text-xs font-semibold text-[#e8ebe9] mb-2">Severity</p>
          <div className="flex flex-col gap-1.5 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#dc2626]" aria-hidden />
              <span className="text-[#e8ebe9]">High (4–5)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#ea580c]" aria-hidden />
              <span className="text-[#e8ebe9]">Medium (2–3)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#eab308]" aria-hidden />
              <span className="text-[#e8ebe9]">Low (1)</span>
            </div>
          </div>
        </div>
        <Link
          href="/report"
          className="absolute bottom-4 right-4 z-[1000] flex h-14 w-14 items-center justify-center rounded-full bg-[#2C6E49] text-white text-2xl shadow-lg hover:bg-[#3d8b5c] transition-colors"
          aria-label="Report an obstacle"
        >
          +
        </Link>
      </div>
    </div>
  );
}
