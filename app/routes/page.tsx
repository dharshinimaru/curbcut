"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import Navbar from "../components/Navbar";
import ObstacleTypeBadge from "../components/ObstacleTypeBadge";
import { obstaclesAlongRoute } from "../lib/routeObstacles";
import type { Obstacle } from "../types";

const RouteMap = dynamic(() => import("../components/RouteMap"), { ssr: false });

export default function RoutesPage() {
  const [startAddr, setStartAddr] = useState("");
  const [endAddr, setEndAddr] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [routeGeoJson, setRouteGeoJson] = useState<{
    type: string;
    features: { geometry: { coordinates: [number, number][] } }[];
  } | null>(null);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);

  useEffect(() => {
    fetch("/data/obstacles.json")
      .then((r) => r.json())
      .then(setObstacles)
      .catch(() => setObstacles([]));
  }, []);

  const routeCoords = routeGeoJson?.features?.[0]?.geometry?.coordinates ?? null;
  const alongRoute = routeCoords
    ? obstaclesAlongRoute(routeCoords, obstacles, 80)
    : [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRouteGeoJson(null);
    if (!startAddr.trim() || !endAddr.trim()) {
      setError("Please enter both start and end addresses.");
      return;
    }
    setLoading(true);
    try {
      const [startRes, endRes] = await Promise.all([
        fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(startAddr + ", Seattle, WA")}&limit=1`
        ),
        fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(endAddr + ", Seattle, WA")}&limit=1`
        ),
      ]);
      const [startGeo, endGeo] = await Promise.all([startRes.json(), endRes.json()]);
      const start = startGeo[0];
      const end = endGeo[0];
      if (!start || !end) {
        setError("Could not find one or both addresses.");
        setLoading(false);
        return;
      }
      const startCoords = [parseFloat(start.lon), parseFloat(start.lat)];
      const endCoords = [parseFloat(end.lon), parseFloat(end.lat)];
      const res = await fetch("/api/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          start: startCoords,
          end: endCoords,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Route request failed");
      }
      const data = await res.json();
      setRouteGeoJson(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-screen bg-[#0f1419] text-[#e8ebe9]">
      <Navbar />
      <div className="pt-14 flex flex-1 min-h-0">
        <div className="w-80 shrink-0 border-r border-[#2C6E49]/30 p-4 flex flex-col gap-4 overflow-auto">
          <h1 className="text-xl font-bold text-[#2C6E49]">Accessible route planner</h1>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1">Start address</label>
              <input
                type="text"
                value={startAddr}
                onChange={(e) => setStartAddr(e.target.value)}
                placeholder="e.g. Pike Place Market"
                className="w-full px-3 py-2 rounded bg-[#1a1f26] border border-[#2C6E49]/50 text-[#e8ebe9] placeholder:text-zinc-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">End address</label>
              <input
                type="text"
                value={endAddr}
                onChange={(e) => setEndAddr(e.target.value)}
                placeholder="e.g. Space Needle"
                className="w-full px-3 py-2 rounded bg-[#1a1f26] border border-[#2C6E49]/50 text-[#e8ebe9] placeholder:text-zinc-500"
              />
            </div>
            {error && (
              <p className="text-sm text-red-400" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 rounded-lg bg-[#2C6E49] text-white font-medium hover:bg-[#3d8b5c] disabled:opacity-50"
            >
              {loading ? "Planning…" : "Plan route"}
            </button>
          </form>
          {routeGeoJson && (
            <>
              <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-3">
                <p className="text-sm font-semibold text-[#2C6E49]">
                  Obstacles along route: {alongRoute.length}
                </p>
              </div>
              {alongRoute.length > 0 && (
                <div className="flex-1 min-h-0 flex flex-col">
                  <p className="text-sm font-medium mb-2">Watch for:</p>
                  <ul className="space-y-2 overflow-auto text-sm">
                    {alongRoute.map((o) => (
                      <li
                        key={o.id}
                        className="flex items-start gap-2 p-2 rounded bg-[#1a1f26] border border-[#2C6E49]/20"
                      >
                        <ObstacleTypeBadge type={o.type} />
                        <div>
                          <span className="text-zinc-400">Severity {o.severity}/5</span>
                          <p className="text-[#e8ebe9]">{o.address}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
        <div className="flex-1 min-w-0 relative">
          <RouteMap
            routeGeoJson={routeGeoJson}
            obstacles={obstacles}
          />
        </div>
      </div>
    </div>
  );
}
