import { OBSTACLE_TYPE_LABELS, type ObstacleType } from "../types";

const typeColors: Record<ObstacleType, string> = {
  broken_curb: "bg-amber-900/60 text-amber-200",
  blocked_ramp: "bg-red-900/60 text-red-200",
  narrow_path: "bg-blue-900/60 text-blue-200",
  surface_hazard: "bg-orange-900/60 text-orange-200",
  missing_ramp: "bg-rose-900/60 text-rose-200",
};

export default function ObstacleTypeBadge({ type }: { type: ObstacleType }) {
  const label = OBSTACLE_TYPE_LABELS[type] ?? type;
  return (
    <span
      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${typeColors[type] ?? "bg-zinc-700 text-zinc-200"}`}
    >
      {label}
    </span>
  );
}
