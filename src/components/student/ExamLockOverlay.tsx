"use client";

import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ExamLockOverlayProps {
  violations: number;
  needsFullscreen: boolean;
  onResume: () => void;
}

// Covers the test while the student is outside the exam window. The timer keeps running.
export const ExamLockOverlay = ({
  violations,
  needsFullscreen,
  onResume,
}: ExamLockOverlayProps) => {
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[var(--color-bg-default)] p-6"
    >
      <div className="max-w-md text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-red-600" />
        <h2 className="mt-4 text-xl font-semibold text-[var(--color-text-default)]">
          {needsFullscreen
            ? "Return to fullscreen to continue"
            : "You left the test window"}
        </h2>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          The test must stay open in fullscreen. Leaving it is recorded and
          your timer keeps running.
        </p>
        {violations > 0 && (
          <p className="mt-3 text-sm font-medium text-red-600">
            You have left the test window {violations}{" "}
            {violations === 1 ? "time" : "times"}. Your teacher can see this.
          </p>
        )}
        <Button className="mt-6" onClick={onResume}>
          Return to test
        </Button>
      </div>
    </div>
  );
};
