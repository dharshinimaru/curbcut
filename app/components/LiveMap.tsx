"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import type { Obstacle } from "../types";
import { getSeverityColor } from "../types";
import ObstacleTypeBadge from "./ObstacleTypeBadge";

// Fix default icon for Next.js (avoids 404 on marker icons)
const DefaultIcon = L.icon({
  iconUrl: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNSIgaGVpZ2h0PSI0MSIgdmlld0JveD0iMCAwIDI1IDQxIj48cGF0aCBmaWxsPSIjMmM2ZTQ5IiBzdHJva2U9IiNmZmYiIHN0cm9rZS13aWR0aD0iMiIgZD0iTTEyIDBDNiAwIDAgNiAwIDEyYzAgOSAxMiAyOSAxMiAyOXMxMi0yMCAxMi0yOWMwLTYtNi0xMi0xMi0xMnoiLz48Y2lyY2xlIGN4PSIxMiIgY3k9IjEyIiByPSI1IiBmaWxsPSIjZmZmIi8+PC9zdmc+",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

const userPositionIcon = L.divIcon({
  html: '<div class="user-dot-pulse" aria-hidden></div>',
  className: "!border-0 !bg-transparent",
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function ObstacleMarkers({ obstacles }: { obstacles: Obstacle[] }) {
  return (
    <>
      {obstacles.map((o) => (
        <CircleMarker
          key={o.id}
          center={[o.lat, o.lng]}
          radius={10}
          pathOptions={{
            color: getSeverityColor(o.severity),
            fillColor: getSeverityColor(o.severity),
            fillOpacity: 0.8,
            weight: 2,
          }}
        >
          <Popup>
            <div className="min-w-[200px] text-left text-zinc-800">
              <div className="mb-2">
                <ObstacleTypeBadge type={o.type} />
              </div>
              <p className="text-sm font-medium">Severity: {o.severity}/5</p>
              <p className="text-sm mt-1">{o.description}</p>
              <p className="text-xs text-zinc-600 mt-2">{o.address}</p>
              <p className="text-xs text-zinc-500">Reported: {o.date_reported}</p>
              <p className="text-xs text-zinc-500">Confirmed: {o.confirmed_count}</p>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </>
  );
}

function MapFollowUser({ userPosition }: { userPosition: { lat: number; lng: number } | null }) {
  const map = useMap();
  useEffect(() => {
    if (!userPosition) return;
    map.setView([userPosition.lat, userPosition.lng], map.getZoom(), { animate: true });
  }, [map, userPosition?.lat, userPosition?.lng]);
  return null;
}

type UserPosition = { lat: number; lng: number } | null;

export default function LiveMap({
  obstacles,
  userPosition = null,
  trail = [],
}: {
  obstacles: Obstacle[];
  userPosition?: UserPosition;
  trail?: [number, number][];
}) {
  const initialCenter: [number, number] = userPosition
    ? [userPosition.lat, userPosition.lng]
    : [47.6062, -122.3321];

  return (
    <MapContainer
      center={initialCenter}
      zoom={12}
      className="h-full w-full"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ObstacleMarkers obstacles={obstacles} />
      {trail.length >= 2 && (
        <Polyline
          positions={trail}
          pathOptions={{ color: "#2C6E49", weight: 5, opacity: 0.9 }}
        />
      )}
      {userPosition && (
        <>
          <Marker position={[userPosition.lat, userPosition.lng]} icon={userPositionIcon} />
          <MapFollowUser userPosition={userPosition} />
        </>
      )}
    </MapContainer>
  );
}
