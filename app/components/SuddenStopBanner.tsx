"use client";

type Props = {
  onReport: () => void;
  onDismiss: () => void;
  nearbyObstacle?: { label: string; distanceM: number };
};

export default function SuddenStopBanner({ onReport, onDismiss, nearbyObstacle }: Props) {
  return (
    <div
      className="fixed top-14 left-0 right-0 z-[1100] bg-red-600 text-white px-4 py-3 shadow-lg border-b border-red-700"
      role="alert"
    >
      <p className="font-semibold">⚠️ Sudden stop detected — did you encounter an obstacle?</p>
      {nearbyObstacle && (
        <p className="text-sm mt-1 opacity-95">
          You may be near: {nearbyObstacle.label} — {Math.round(nearbyObstacle.distanceM)} meters ahead.
        </p>
      )}
      <div className="flex gap-3 mt-3">
        <button
          type="button"
          onClick={onReport}
          className="px-4 py-2 rounded-lg bg-white text-red-600 font-medium hover:bg-red-50"
        >
          Yes, Report It
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="px-4 py-2 rounded-lg bg-red-700 text-white font-medium hover:bg-red-800"
        >
          No, I&apos;m fine
        </button>
      </div>
    </div>
  );
}
