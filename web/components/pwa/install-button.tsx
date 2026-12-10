"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const STANDALONE = "(display-mode: standalone)";

function subscribeDisplayMode(onChange: () => void) {
  const query = window.matchMedia(STANDALONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function isStandalone() {
  return window.matchMedia(STANDALONE).matches || (navigator as { standalone?: boolean }).standalone === true;
}

function isIOS() {
  // iPadOS reports itself as a Mac; touch support gives it away.
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

const noSubscribe = () => () => {};

/**
 * "Install app": Chrome/Edge/Android show their install dialog; iOS has no API, so we explain
 * Share → Add to Home Screen. Hidden when already running as an installed app.
 */
export function InstallButton() {
  const standalone = useSyncExternalStore(subscribeDisplayMode, isStandalone, () => true);
  const ios = useSyncExternalStore(noSubscribe, isIOS, () => false);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [showHint, setShowHint] = useState(false);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => setPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone) return null;

  if (prompt) {
    return (
      <Button
        variant="outline"
        size="sm"
        aria-label="Install app"
        onClick={async () => {
          await prompt.prompt();
          await prompt.userChoice;
          setPrompt(null);
        }}
      >
        <Download />
        <span className="hidden sm:inline">Install app</span>
      </Button>
    );
  }

  if (ios) {
    return (
      <div className="relative">
        <Button variant="outline" size="sm" aria-label="Install app" aria-expanded={showHint} onClick={() => setShowHint((v) => !v)}>
          <Download />
          <span className="hidden sm:inline">Install app</span>
        </Button>
        {showHint && (
          <p
            role="note"
            className="absolute right-0 z-50 mt-2 w-56 rounded-lg border bg-background p-3 text-sm shadow-md"
          >
            Tap the <strong>Share</strong> button in Safari, then <strong>Add to Home Screen</strong>.
          </p>
        )}
      </div>
    );
  }

  return null;
}
