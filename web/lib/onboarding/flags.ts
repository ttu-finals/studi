"use client";

import { useSyncExternalStore } from "react";

/**
 * Small per-device flags for onboarding ("tour seen", "checklist hidden"). They live in
 * localStorage, keyed by user, so nothing needs a database write. The checklist itself is
 * worked out from real data, so a new device only means seeing the welcome again.
 */
const CHANGED = "studi:onboarding";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("hashchange", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function read(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false; // Storage blocked: behave as a first visit.
  }
}

export function tourKey(userId: string) {
  return `studi-tour-done:${userId}`;
}

export function checklistKey(userId: string) {
  return `studi-start-hidden:${userId}`;
}

/** `serverValue` is used while rendering on the server and hydrating, before storage can be read. */
export function useFlag(key: string, serverValue: boolean) {
  return useSyncExternalStore(subscribe, () => read(key), () => serverValue);
}

export function setFlag(key: string, on: boolean) {
  try {
    if (on) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
  } catch {
    // Storage blocked: the flag only lasts for this page.
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** "#tour" in the address opens the walk-through again (linked from Home and Account). */
export const TOUR_HASH = "#tour";

export function useTourRequested() {
  return useSyncExternalStore(subscribe, () => location.hash === TOUR_HASH, () => false);
}

export function clearTourRequest() {
  if (location.hash !== TOUR_HASH) return;
  history.replaceState(history.state, "", location.pathname + location.search);
  window.dispatchEvent(new Event(CHANGED));
}
