export type ObstacleType =
  | "broken_curb"
  | "blocked_ramp"
  | "narrow_path"
  | "surface_hazard"
  | "missing_ramp";

export interface Obstacle {
  id: string;
  lat: number;
  lng: number;
  type: ObstacleType;
  severity: number;
  description: string;
  address: string;
  date_reported: string;
  confirmed_count: number;
}

export const OBSTACLE_TYPE_LABELS: Record<ObstacleType, string> = {
  broken_curb: "Broken curb",
  blocked_ramp: "Blocked ramp",
  narrow_path: "Narrow path",
  surface_hazard: "Surface hazard",
  missing_ramp: "Missing ramp",
};

export function getSeverityColor(severity: number): string {
  if (severity >= 4) return "#dc2626"; // red
  if (severity >= 2) return "#ea580c"; // orange
  return "#eab308"; // yellow
}
