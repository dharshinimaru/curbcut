"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Navbar from "../components/Navbar";
import ObstacleTypeBadge from "../components/ObstacleTypeBadge";
import type { ObstacleType } from "../types";

type Checklist = {
  curb_cut_ok?: boolean;
  path_width_ok?: boolean;
  no_blockers?: boolean;
  surface_ok?: boolean;
  slope_ok?: boolean;
  notes?: string;
};

type ClassifyResult = {
  checklist?: Checklist;
  type: ObstacleType | "none";
  severity: number;
  description: string;
  confidence: number | string;
};

type Prefill = { lat: number; lng: number; photoBase64: string; classifyResult?: ClassifyResult };

function ReportForm() {
  const searchParams = useSearchParams();
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  const [prefillCoords, setPrefillCoords] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    if (searchParams.get("prefill") !== "1") return;
    try {
      const raw = sessionStorage.getItem("reportPrefill");
      if (!raw) return;
      const prefill: Prefill = JSON.parse(raw);
      sessionStorage.removeItem("reportPrefill");
      if (prefill.photoBase64 && prefill.lat != null && prefill.lng != null) {
        const bin = atob(prefill.photoBase64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        const blob = new Blob([arr], { type: "image/jpeg" });
        setFile(new File([blob], "photo.jpg", { type: "image/jpeg" }));
        setAddress("Current location (from GPS)");
        setPrefillCoords({ lat: prefill.lat, lng: prefill.lng });
        if (prefill.classifyResult) setResult(prefill.classifyResult as ClassifyResult);
      }
    } catch {
      // ignore
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setError("Please select a photo.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve((r.result as string).split(",")[1] ?? "");
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || res.statusText);
      }
      const data = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Classification failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirm() {
    if (!result || result.type === "none") return;
    let lat: number;
    let lng: number;
    if (prefillCoords) {
      lat = prefillCoords.lat;
      lng = prefillCoords.lng;
    } else {
      if (!address.trim()) {
        setError("Please enter an address to add this report to the map.");
        return;
      }
      const geoRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ", Seattle, WA")}&limit=1`
      );
      const geo = await geoRes.json();
      lat = geo[0] ? parseFloat(geo[0].lat) : 47.6062;
      lng = geo[0] ? parseFloat(geo[0].lon) : -122.3321;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/obstacles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat,
          lng,
          type: result.type,
          severity: result.severity,
          description: result.description,
          address: address.trim() || "Current location (GPS)",
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || res.statusText);
      }
      window.location.href = "/";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#e8ebe9]">
      <Navbar />
      <main className="pt-20 px-4 pb-12 max-w-xl mx-auto">
        <h1 className="text-2xl font-bold text-[#2C6E49] mb-6">Report an obstacle</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">Photo</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
                setError(null);
              }}
              className="block w-full text-sm text-[#e8ebe9] file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:bg-[#2C6E49] file:text-white file:font-medium"
            />
          </div>
          {error && (
            <p className="text-sm text-red-400" role="alert">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading || !file}
            className="w-full py-3 rounded-lg bg-[#2C6E49] text-white font-medium hover:bg-[#3d8b5c] disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading ? "Analyzing…" : "Analyze photo"}
          </button>
        </form>

        {result && (
          <div className="mt-8 p-4 rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40">
            <h2 className="text-lg font-semibold text-[#2C6E49] mb-3">AI result</h2>
            {result.checklist && (
              <div className="mb-4 p-3 rounded bg-[#0f1419] border border-[#2C6E49]/30 space-y-2 text-sm">
                <p className="font-medium text-[#e8ebe9] mb-2">Checklist</p>
                <ul className="space-y-1.5">
                  <li className="flex items-center gap-2">
                    <span className={result.checklist.curb_cut_ok ? "text-[#2C6E49]" : "text-amber-400"}>
                      {result.checklist.curb_cut_ok ? "✓" : "✗"}
                    </span>
                    <span className="text-zinc-300">Curb cut present and undamaged</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className={result.checklist.path_width_ok ? "text-[#2C6E49]" : "text-amber-400"}>
                      {result.checklist.path_width_ok ? "✓" : "✗"}
                    </span>
                    <span className="text-zinc-300">Path width &gt;36 in</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className={result.checklist.no_blockers ? "text-[#2C6E49]" : "text-amber-400"}>
                      {result.checklist.no_blockers ? "✓" : "✗"}
                    </span>
                    <span className="text-zinc-300">No objects blocking path</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className={result.checklist.surface_ok ? "text-[#2C6E49]" : "text-amber-400"}>
                      {result.checklist.surface_ok ? "✓" : "✗"}
                    </span>
                    <span className="text-zinc-300">Surface even and slip-free</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span className={result.checklist.slope_ok ? "text-[#2C6E49]" : "text-amber-400"}>
                      {result.checklist.slope_ok ? "✓" : "✗"}
                    </span>
                    <span className="text-zinc-300">Slope ≤8.33%</span>
                  </li>
                </ul>
                {result.checklist.notes && (
                  <p className="text-xs text-zinc-400 mt-2 pt-2 border-t border-[#2C6E49]/20">
                    {result.checklist.notes}
                  </p>
                )}
              </div>
            )}
            {result.type !== "none" ? (
              <>
                <div className="mb-2">
                  <ObstacleTypeBadge type={result.type as ObstacleType} />
                </div>
                <p className="text-sm">Severity: {result.severity}/5</p>
                <p className="text-sm mt-1">{result.description}</p>
                <p className="text-xs text-zinc-400 mt-2">
                  Confidence: {typeof result.confidence === "number" ? `${(result.confidence * 100).toFixed(0)}%` : result.confidence}
                </p>
                <div className="mt-4">
                  <label className="block text-sm font-medium mb-2">Address (required to add to map)</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 100 Pike St, Seattle"
                    className="w-full px-3 py-2 rounded bg-[#0f1419] border border-[#2C6E49]/50 text-[#e8ebe9] placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    onClick={handleConfirm}
                    disabled={saving}
                    className="mt-3 w-full py-3 rounded-lg bg-[#2C6E49] text-white font-medium hover:bg-[#3d8b5c] disabled:opacity-50"
                  >
                    {saving ? "Saving…" : "Confirm & Add to Map"}
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm">No accessibility obstacle detected in this photo.</p>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ReportPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1419] text-[#e8ebe9]">
        <Navbar />
        <main className="pt-20 px-4 pb-12 max-w-xl mx-auto">
          <div className="animate-pulse text-zinc-400">Loading…</div>
        </main>
      </div>
    }>
      <ReportForm />
    </Suspense>
  );
}
