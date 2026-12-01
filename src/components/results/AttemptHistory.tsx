"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { AssessmentStudentResult } from "@/types/question";

interface StudentNameCellProps {
  result: AssessmentStudentResult;
  baseUrl: string;
  canManageParam: string;
}

const formatWhen = (value: string | null) =>
  value ? value.replace("T", " ").slice(0, 16) : "—";

// ─── StudentNameCell ──────────────────────────────────────────────────────────

export const StudentNameCell = ({
  result: a,
  baseUrl,
  canManageParam,
}: StudentNameCellProps) => {
  const [expanded, setExpanded] = useState(false);
  const previous = a.previousAttempts ?? [];
  const attemptNumber = a.attemptNumber ?? previous.length + 1;

  return (
    <div className="flex flex-col gap-2 py-1">
      <span className="flex items-center gap-2">
        <Avatar className="h-7 w-7">
          <AvatarFallback className="bg-[var(--color-bg-muted)] text-[10px] text-[var(--color-text-subtle)]">
            {(a.studentName || "?")[0]}
          </AvatarFallback>
        </Avatar>
        <span className="text-[var(--color-text-default)]">{a.studentName}</span>
        {attemptNumber > 1 && (
          <span className="rounded-full bg-[var(--color-bg-badge-blue)] px-2 py-0.5 text-xs font-medium text-[var(--blue-700)]">
            Attempt {attemptNumber}
          </span>
        )}
        {previous.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-0.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text-default)]"
          >
            History
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", expanded && "rotate-180")}
            />
          </button>
        )}
      </span>

      {expanded && previous.length > 0 && (
        <ul className="ml-9 space-y-1.5 rounded-md border border-[var(--color-border-default)] bg-[var(--color-bg-card-subtle)] p-2 text-xs">
          {previous.map((p) => (
            <li key={p.studentAssessmentId} className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <Link
                  href={`${baseUrl}/results/${p.studentAssessmentId}?canManage=${canManageParam}`}
                  className="font-medium text-[var(--blue-600)] hover:underline"
                >
                  Attempt {p.attemptNumber}
                </Link>
                <span className="text-[var(--color-text-muted)]">
                  {p.status.replace("_", " ").toLowerCase()}
                </span>
                <span>
                  {p.score !== null ? `${p.score} / ${p.totalMarks}` : "—"}
                </span>
                <span className="text-[var(--color-text-muted)]">
                  {formatWhen(p.submissionTime)}
                </span>
              </div>
              {p.retakeReason && (
                <div className="text-[var(--color-text-muted)]">
                  Reason: {p.retakeReason}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
