"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// How often an open, visible tab fetches the latest lists, items and invites.
const EVERY_MS = 5000;

/*
  Keeps shared lists in step between people. It asks the server for fresh data every few
  seconds while the tab is on screen, and straight away when you come back to the tab.
  Client state (open menus, half-typed text) survives a refresh, but it still waits while
  you're typing into a field or holding the pointer down (dragging), so nothing jumps
  under your hand.
*/
export function LiveRefresh() {
  const router = useRouter();

  useEffect(() => {
    let pressed = false;
    let last = 0;

    const typing = () => {
      const el = document.activeElement;
      return (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.value.trim() !== "";
    };

    const refresh = () => {
      if (document.visibilityState !== "visible" || pressed || typing()) return;
      if (Date.now() - last < 1000) return; // focus and visibility often fire together
      last = Date.now();
      router.refresh();
    };

    const down = () => (pressed = true);
    const up = () => (pressed = false);
    const timer = setInterval(refresh, EVERY_MS);

    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
    };
  }, [router]);

  return null;
}
