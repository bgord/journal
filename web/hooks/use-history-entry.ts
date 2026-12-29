import { useMatch, useRouterState } from "@tanstack/react-router";
import { useState } from "react";

// While leaving, the location already points to the next page, so only this page's locations count
export function useHistoryEntry(): string | undefined {
  const pathname = useMatch({ strict: false, select: (match) => match.pathname });
  const location = useRouterState({ select: (state) => state.location });
  const [entry, setEntry] = useState(location.state.__TSR_key);

  if (location.pathname === pathname && location.state.__TSR_key !== entry) {
    setEntry(location.state.__TSR_key);
  }

  return entry;
}
