import { NextRequest, NextResponse } from "next/server";
import { addObstacle } from "../../lib/obstacles";
import type { ObstacleType } from "../../types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      lat,
      lng,
      type,
      severity,
      description,
      address,
    }: {
      lat: number;
      lng: number;
      type: ObstacleType;
      severity: number;
      description: string;
      address: string;
    } = body;
    if (
      typeof lat !== "number" ||
      typeof lng !== "number" ||
      !type ||
      typeof severity !== "number" ||
      !description
    ) {
      return NextResponse.json(
        { error: "Missing required fields: lat, lng, type, severity, description" },
        { status: 400 }
      );
    }
    const validTypes: ObstacleType[] = [
      "broken_curb",
      "blocked_ramp",
      "narrow_path",
      "surface_hazard",
      "missing_ramp",
    ];
    if (!validTypes.includes(type)) {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }
    const date_reported = new Date().toISOString().slice(0, 10);
    const obstacle = addObstacle({
      lat,
      lng,
      type,
      severity: Math.min(5, Math.max(1, severity)),
      description,
      address: address || "",
      date_reported,
      confirmed_count: 1,
    });
    return NextResponse.json(obstacle);
  } catch (e) {
    console.error("Add obstacle error:", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to save" },
      { status: 500 }
    );
  }
}
