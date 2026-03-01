import Navbar from "../components/Navbar";
import ObstacleTypeBadge from "../components/ObstacleTypeBadge";
import { getObstacles } from "../lib/obstacles";
import { OBSTACLE_TYPE_LABELS, type ObstacleType } from "../types";

export default function DashboardPage() {
  const obstacles = getObstacles();
  const sorted = [...obstacles].sort((a, b) => b.severity - a.severity);
  const total = obstacles.length;
  const critical = obstacles.filter((o) => o.severity >= 4).length;
  const avgSeverity =
    total > 0
      ? (obstacles.reduce((s, o) => s + o.severity, 0) / total).toFixed(1)
      : "0";
  const byType = obstacles.reduce<Record<ObstacleType, number>>(
    (acc, o) => {
      acc[o.type] = (acc[o.type] ?? 0) + 1;
      return acc;
    },
    {
      broken_curb: 0,
      blocked_ramp: 0,
      narrow_path: 0,
      surface_hazard: 0,
      missing_ramp: 0,
    }
  );
  const types = (Object.keys(byType) as ObstacleType[]).filter((t) => byType[t] > 0);
  const maxCount = Math.max(...Object.values(byType), 1);
  const mostCommonType: ObstacleType =
    (Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0] as ObstacleType) ?? "surface_hazard";

  return (
    <div className="min-h-screen bg-[#0f1419] text-[#e8ebe9]">
      <Navbar />
      <main className="pt-20 px-4 pb-12 max-w-6xl mx-auto">
        <h1 className="text-2xl font-bold text-[#2C6E49] mb-6">Equity dashboard</h1>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-4">
            <p className="text-sm text-zinc-400">Total reported</p>
            <p className="text-2xl font-bold text-[#2C6E49]">{total}</p>
          </div>
          <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-4">
            <p className="text-sm text-zinc-400">Critical (4–5)</p>
            <p className="text-2xl font-bold text-red-400">{critical}</p>
          </div>
          <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-4">
            <p className="text-sm text-zinc-400">Most common type</p>
            <p className="text-lg font-bold text-[#e8ebe9]">
              {OBSTACLE_TYPE_LABELS[mostCommonType]}
            </p>
          </div>
          <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-4">
            <p className="text-sm text-zinc-400">Avg severity</p>
            <p className="text-2xl font-bold text-[#2C6E49]">{avgSeverity}</p>
          </div>
        </div>

        <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 p-4 mb-8">
          <h2 className="text-lg font-semibold text-[#2C6E49] mb-4">Obstacles by type</h2>
          <svg
            viewBox="0 0 400 220"
            className="w-full h-52"
            aria-label="Bar chart of obstacle counts by type"
          >
            {types.map((type, i) => {
              const count = byType[type];
              const w = (count / maxCount) * 320;
              const x = 80;
              const y = 30 + i * 36;
              return (
                <g key={type}>
                  <text
                    x="0"
                    y={y + 12}
                    fill="#e8ebe9"
                    fontSize="12"
                    className="font-sans"
                  >
                    {OBSTACLE_TYPE_LABELS[type]}
                  </text>
                  <rect
                    x={x}
                    y={y - 10}
                    width={w}
                    height="20"
                    fill="#2C6E49"
                    rx="4"
                  />
                  <text
                    x={x + w + 6}
                    y={y + 12}
                    fill="#9ca3af"
                    fontSize="12"
                  >
                    {count}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="rounded-lg bg-[#1a1f26] border border-[#2C6E49]/40 overflow-hidden">
          <h2 className="text-lg font-semibold text-[#2C6E49] p-4">All obstacles</h2>
          <div className="overflow-auto max-h-[400px]">
            <table className="w-full text-sm text-left">
              <thead className="sticky top-0 bg-[#1a1f26] border-b border-[#2C6E49]/40">
                <tr>
                  <th className="p-3 font-medium text-zinc-400">Type</th>
                  <th className="p-3 font-medium text-zinc-400">Severity</th>
                  <th className="p-3 font-medium text-zinc-400">Address</th>
                  <th className="p-3 font-medium text-zinc-400">Date</th>
                  <th className="p-3 font-medium text-zinc-400">Confirmed</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-[#2C6E49]/20 hover:bg-[#0f1419]/50"
                  >
                    <td className="p-3">
                      <ObstacleTypeBadge type={o.type} />
                    </td>
                    <td className="p-3 text-[#e8ebe9]">{o.severity}/5</td>
                    <td className="p-3 text-zinc-300">{o.address}</td>
                    <td className="p-3 text-zinc-400">{o.date_reported}</td>
                    <td className="p-3 text-zinc-400">{o.confirmed_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
