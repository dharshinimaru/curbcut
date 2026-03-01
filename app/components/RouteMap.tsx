"use client";

import { MapContainer, TileLayer, Polyline, CircleMarker, Popup } from "react-leaflet";
import L from "leaflet";
import type { Obstacle } from "../types";
import { getSeverityColor } from "../types";
import ObstacleTypeBadge from "./ObstacleTypeBadge";
import { obstaclesAlongRoute } from "../lib/routeObstacles";

L.Marker.prototype.options.icon = L.icon({
  iconUrl: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNSIgaGVpZ2h0PSI0MSIgdmlld0JveD0iMCAwIDI1IDQxIj48cGF0aCBmaWxsPSIjMmM2ZTQ5IiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMiIgZD0iTTEyIDBDNiAwIDAgNiAwIDEyYzAgOSAxMiAyOSAxMiAyOXMxMi0yMCAxMi0yOWMwLTYtNi0xMi0xMi0xMnoiLz48Y2lyY2xlIGN4PSIxMiIgY3k9IjEyIiByPSI1IiBmaWxsPSIjZmZmIi8+PC9zdmc+",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

type RouteMapProps = {
  routeGeoJson: { type: string; features: { geometry: { coordinates: [number, number][] } }[] } | null;
  obstacles: Obstacle[];
  start?: [number, number] | null;
  end?: [number, number] | null;
};

export default function RouteMap({ routeGeoJson, obstacles }: RouteMapProps) {
  const coords =
    routeGeoJson?.features?.[0]?.geometry?.coordinates?.map((c) => [c[1], c[0]] as [number, number]) ?? null;

  const center: [number, number] =
    coords && coords.length
      ? coords[Math.floor(coords.length / 2)]
      : [47.6062, -122.3321];
  const bounds =
    coords && coords.length
      ? L.latLngBounds(coords)
      : null;

  return (
    <MapContainer
      center={center}
      zoom={bounds ? 14 : 12}
      className="h-full w-full"
      scrollWheelZoom
      bounds={bounds ?? undefined}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {coords && <Polyline positions={coords} pathOptions={{ color: "#2C6E49", weight: 5 }} />}
      {obstacles.map((o) => (
        <CircleMarker
          key={o.id}
          center={[o.lat, o.lng]}
          radius={8}
          pathOptions={{
            color: getSeverityColor(o.severity),
            fillColor: getSeverityColor(o.severity),
            fillOpacity: 0.8,
            weight: 2,
          }}
        >
          <Popup>
            <div className="min-w-[180px] text-left text-zinc-800">
              <ObstacleTypeBadge type={o.type} />
              <p className="text-sm mt-1">Severity: {o.severity}/5</p>
              <p className="text-xs text-zinc-600 mt-1">{o.address}</p>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
