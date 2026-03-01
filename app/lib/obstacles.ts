import { readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import type { Obstacle } from "../types";

const DATA_PATH = path.join(process.cwd(), "public", "data", "obstacles.json");

export function getObstacles(): Obstacle[] {
  if (!existsSync(DATA_PATH)) return [];
  const data = readFileSync(DATA_PATH, "utf-8");
  return JSON.parse(data);
}

export function saveObstacles(obstacles: Obstacle[]): void {
  writeFileSync(DATA_PATH, JSON.stringify(obstacles, null, 2), "utf-8");
}

export function addObstacle(obstacle: Omit<Obstacle, "id">): Obstacle {
  const obstacles = getObstacles();
  const id = String(Math.max(0, ...obstacles.map((o) => parseInt(o.id, 10))) + 1);
  const newObstacle: Obstacle = { ...obstacle, id };
  saveObstacles([...obstacles, newObstacle]);
  return newObstacle;
}
