import type { Obstacle } from "../types";

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1e-10;
  let t = ((px - x1) * dx + (py - y1) * dy) / (len * len);
  t = Math.max(0, Math.min(1, t));
  const nx = x1 + t * dx;
  const ny = y1 + t * dy;
  const d = Math.sqrt((px - nx) ** 2 + (py - ny) ** 2);
  return d * 111320 * Math.cos((py * Math.PI) / 180);
}

export function obstaclesAlongRoute(
  routeCoords: [number, number][],
  obstacles: Obstacle[],
  maxDistanceMeters: number
): Obstacle[] {
  return obstacles.filter((o) => {
    const oLng = o.lng;
    const oLat = o.lat;
    let minD = Infinity;
    for (let i = 0; i < routeCoords.length - 1; i++) {
      const [x1, y1] = routeCoords[i];
      const [x2, y2] = routeCoords[i + 1];
      const d = pointToSegmentDistance(oLng, oLat, x1, y1, x2, y2);
      if (d < minD) minD = d;
    }
    return minD <= maxDistanceMeters;
  });
}
