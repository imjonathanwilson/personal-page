"use client";

import { useEffect } from "react";
import { useFsn } from "../FsnScene";

export const ADVENTURE_PATH = "/projects/lanternfall";

// Visiting /#play opens the game and un-minimizes the terminal (also on later hash changes).
export function usePlayDeepLink() {
  const { openFile, setTerminalMinimized } = useFsn();
  useEffect(() => {
    const openIfRequested = () => {
      if (window.location.hash !== "#play") return;
      openFile(ADVENTURE_PATH);
      setTerminalMinimized(false);
    };
    // Clicking a #play link while the hash is already #play fires no hashchange, so handle the click too.
    const openOnLinkClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element) || !target.closest('a[href="#play"]'))
        return;
      openFile(ADVENTURE_PATH);
      setTerminalMinimized(false);
    };
    openIfRequested();
    window.addEventListener("hashchange", openIfRequested);
    document.addEventListener("click", openOnLinkClick);
    return () => {
      window.removeEventListener("hashchange", openIfRequested);
      document.removeEventListener("click", openOnLinkClick);
    };
  }, [openFile, setTerminalMinimized]);
}
