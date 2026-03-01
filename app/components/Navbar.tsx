"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWalkingMode } from "../contexts/WalkingModeContext";

const navLinks = [
  { href: "/", label: "Map" },
  { href: "/camera", label: "Live Scan" },
  { href: "/report", label: "Report" },
  { href: "/routes", label: "Routes" },
  { href: "/dashboard", label: "Dashboard" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { walkingMode, setWalkingMode } = useWalkingMode();
  const isMapPage = pathname === "/";

  return (
    <nav className="fixed top-0 left-0 right-0 z-[1000] flex items-center justify-between bg-[#0f1419] px-4 py-3 shadow-lg border-b border-[#2C6E49]/30">
      <Link href="/" className="text-xl font-bold text-[#2C6E49] hover:text-[#3d8b5c] transition-colors">
        ClearWay ♿
      </Link>
      <div className="flex items-center gap-6">
        <ul className="flex gap-6">
          {navLinks.map(({ href, label }) => (
            <li key={href}>
              <Link
                href={href}
                className="text-[#e8ebe9] hover:text-[#2C6E49] transition-colors font-medium"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        {isMapPage && (
          <button
            type="button"
            onClick={() => setWalkingMode(!walkingMode)}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              walkingMode
                ? "bg-[#2C6E49] text-white"
                : "bg-[#1a1f26] text-[#e8ebe9] border border-[#2C6E49]/50 hover:bg-[#2C6E49]/20"
            }`}
          >
            {walkingMode ? "Walking mode ON" : "Start Walking Mode"}
          </button>
        )}
      </div>
    </nav>
  );
}
