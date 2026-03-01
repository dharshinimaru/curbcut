import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { start, end } = await req.json();
    const [startLng, startLat] = Array.isArray(start) ? start : [start?.lng, start?.lat];
    const [endLng, endLat] = Array.isArray(end) ? end : [end?.lng, end?.lat];
    if (
      typeof startLat !== "number" ||
      typeof startLng !== "number" ||
      typeof endLat !== "number" ||
      typeof endLng !== "number"
    ) {
      return NextResponse.json(
        { error: "Invalid start or end coordinates" },
        { status: 400 }
      );
    }
    const key = process.env.ORS_API_KEY;
    if (!key) {
      return NextResponse.json(
        { error: "ORS_API_KEY not configured" },
        { status: 500 }
      );
    }
    const res = await fetch("https://api.openrouteservice.org/v2/directions/foot-walking/geojson", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: key,
      },
      body: JSON.stringify({
        coordinates: [
          [startLng, startLat],
          [endLng, endLat],
        ],
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      return NextResponse.json(
        { error: err || "Route request failed" },
        { status: res.status }
      );
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch (e) {
    console.error("Route error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Route failed" },
      { status: 500 }
    );
  }
}
