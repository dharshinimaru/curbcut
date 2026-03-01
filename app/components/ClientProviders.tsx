"use client";

import { WalkingModeProvider } from "../contexts/WalkingModeContext";

export default function ClientProviders({ children }: { children: React.ReactNode }) {
  return <WalkingModeProvider>{children}</WalkingModeProvider>;
}
