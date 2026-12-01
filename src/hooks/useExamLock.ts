"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Browsers can't truly lock a tab, so this makes leaving the test window visible and
// recorded: fullscreen is required, and every time the student leaves it (tab switch,
// window blur, exiting fullscreen) for longer than the grace period it counts as a
// violation. The test is hidden behind an overlay until they come back.

interface UseExamLockOptions {
  enabled: boolean;
  /** Storage key so the count survives a refresh. */
  storageKey: string;
  graceMs?: number;
  onViolation?: (info: { type: ViolationType; count: number }) => void;
}

export type ViolationType = "TAB_HIDDEN" | "WINDOW_BLUR" | "FULLSCREEN_EXIT";

const supportsFullscreen = () =>
  typeof document !== "undefined" && document.fullscreenEnabled === true;

export const requestExamFullscreen = async () => {
  if (!supportsFullscreen() || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    // Denied or unsupported; the overlay lets the student retry.
  }
};

export const useExamLock = ({
  enabled,
  storageKey,
  graceMs = 3000,
  onViolation,
}: UseExamLockOptions) => {
  const [violations, setViolations] = useState(0);
  const [away, setAway] = useState(false);
  const [fullscreenOk, setFullscreenOk] = useState(true);

  const reasonRef = useRef<ViolationType | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countedRef = useRef(false);
  const onViolationRef = useRef(onViolation);
  useEffect(() => {
    onViolationRef.current = onViolation;
  }, [onViolation]);

  // Restore the persisted count after a refresh.
  useEffect(() => {
    if (!enabled) return;
    const stored = Number(localStorage.getItem(storageKey) ?? 0);
    const id = setTimeout(() => setViolations(stored), 0);
    return () => clearTimeout(id);
  }, [enabled, storageKey]);

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const leave = useCallback(
    (type: ViolationType) => {
      setAway(true);
      if (countedRef.current || timerRef.current) return;
      reasonRef.current = type;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        countedRef.current = true;
        setViolations((prev) => {
          const next = prev + 1;
          localStorage.setItem(storageKey, String(next));
          onViolationRef.current?.({
            type: reasonRef.current ?? type,
            count: next,
          });
          return next;
        });
      }, graceMs);
    },
    [graceMs, storageKey],
  );

  useEffect(() => {
    if (!enabled) return;

    const check = (type: ViolationType) => {
      const hidden = document.visibilityState === "hidden";
      const fsLost = supportsFullscreen() && !document.fullscreenElement;
      setFullscreenOk(!fsLost);
      if (hidden || fsLost || !document.hasFocus()) {
        leave(hidden ? "TAB_HIDDEN" : fsLost ? "FULLSCREEN_EXIT" : type);
      } else {
        clearTimer();
        countedRef.current = false;
        setAway(false);
      }
    };

    const onVisibility = () => check("TAB_HIDDEN");
    const onBlur = () => check("WINDOW_BLUR");
    const onFocus = () => check("WINDOW_BLUR");
    const onFullscreen = () => check("FULLSCREEN_EXIT");
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    // Initial state on mount: fullscreen may not be active yet (e.g. after a refresh).
    // Show the overlay but don't count it as a violation.
    const fsMissing = supportsFullscreen() && !document.fullscreenElement;
    const initial = setTimeout(() => {
      setFullscreenOk(!fsMissing);
      if (fsMissing) setAway(true);
    }, 0);

    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("beforeunload", onBeforeUnload);

    return () => {
      clearTimeout(initial);
      clearTimer();
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [enabled, leave]);

  const resume = useCallback(async () => {
    await requestExamFullscreen();
    countedRef.current = false;
    if (!supportsFullscreen() || document.fullscreenElement) {
      setFullscreenOk(true);
      if (document.visibilityState === "visible") setAway(false);
    }
  }, []);

  const exit = useCallback(async () => {
    localStorage.removeItem(storageKey);
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // ignore
      }
    }
  }, [storageKey]);

  return {
    violations,
    away: enabled && away,
    fullscreenOk,
    resume,
    exit,
  };
};
