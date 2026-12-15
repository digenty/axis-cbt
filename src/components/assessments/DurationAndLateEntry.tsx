"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  startHour: string;
  startMinute: string;
  amPm: "AM" | "PM";
  duration: number;
  lateEntryMinutes: number | null;
  onDurationChange: (v: number) => void;
  onLateEntryChange: (v: number | null) => void;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const entryClosesLabel = (
  startHour: string,
  startMinute: string,
  amPm: "AM" | "PM",
  lateEntryMinutes: number,
): string => {
  const hour24 = (Number(startHour) % 12) + (amPm === "PM" ? 12 : 0);
  const total = hour24 * 60 + Number(startMinute) + lateEntryMinutes;
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

// ─── Component ────────────────────────────────────────────────────────────────

export const DurationAndLateEntry = ({
  startHour,
  startMinute,
  amPm,
  duration,
  lateEntryMinutes,
  onDurationChange,
  onLateEntryChange,
}: Props) => (
  <div className="space-y-1.5">
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">
          Duration{" "}
          <span className="font-normal text-[var(--color-text-muted)]">
            (minutes)
          </span>
        </Label>
        <Input
          type="number"
          min={1}
          value={duration}
          onChange={(e) => onDurationChange(Number(e.target.value) || 0)}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-sm font-medium">
          Late entry{" "}
          <span className="font-normal text-[var(--color-text-muted)]">
            (minutes)
          </span>
        </Label>
        <Input
          type="number"
          min={0}
          placeholder="Optional"
          value={lateEntryMinutes ?? ""}
          onChange={(e) =>
            onLateEntryChange(
              e.target.value === ""
                ? null
                : Math.max(0, Math.floor(Number(e.target.value) || 0)),
            )
          }
        />
      </div>
    </div>
    {lateEntryMinutes != null && (
      <p className="text-xs text-[var(--color-text-muted)]">
        Students can start until{" "}
        {entryClosesLabel(startHour, startMinute, amPm, lateEntryMinutes)}. Each
        student gets the full {duration} minutes from when they start.
      </p>
    )}
  </div>
);
