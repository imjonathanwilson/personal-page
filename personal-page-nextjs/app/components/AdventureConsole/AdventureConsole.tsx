"use client";

import { useState } from "react";
import AdventureErrorBoundary from "./AdventureErrorBoundary";
import GameConsole from "./GameConsole";

export default function AdventureConsole({ onExit }: { onExit: () => void }) {
  const [attempt, setAttempt] = useState(0);
  return (
    <AdventureErrorBoundary onRetry={() => setAttempt((count) => count + 1)}>
      <GameConsole key={attempt} onExit={onExit} />
    </AdventureErrorBoundary>
  );
}
