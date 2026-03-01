"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

type WalkingModeContextValue = {
  walkingMode: boolean;
  setWalkingMode: (on: boolean) => void;
};

const WalkingModeContext = createContext<WalkingModeContextValue | null>(null);

export function WalkingModeProvider({ children }: { children: ReactNode }) {
  const [walkingMode, setWalkingMode] = useState(false);
  const setter = useCallback((on: boolean) => setWalkingMode(on), []);
  return (
    <WalkingModeContext.Provider value={{ walkingMode, setWalkingMode: setter }}>
      {children}
    </WalkingModeContext.Provider>
  );
}

export function useWalkingMode(): WalkingModeContextValue {
  const ctx = useContext(WalkingModeContext);
  if (!ctx) throw new Error("useWalkingMode must be used within WalkingModeProvider");
  return ctx;
}
