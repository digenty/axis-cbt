"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/Modal";
import { MobileDrawer } from "@/components/MobileDrawer";
import { toast } from "@/components/common/Toast";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useGrantRetake } from "@/hooks/queryHooks/useAssessment";
import { isPastInLagos, nowInLagos, toApiDateTime } from "@/lib/lagos-time";
import type { GrantRetakeResult } from "@/types/question";

interface AllowRetakeDialogProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  assessmentId: number;
  assessmentEndDateTime?: string | null;
  student: { studentId: number; studentName: string } | null;
  onGranted: (result: GrantRetakeResult, studentName: string) => void;
}

const MAX_REASON = 500;

// ─── Form body ────────────────────────────────────────────────────────────────

const Body = ({
  assessmentId,
  assessmentEndDateTime,
  student,
  setOpen,
  onGranted,
}: Omit<AllowRetakeDialogProps, "open">) => {
  const grant = useGrantRetake(assessmentId);
  const [reason, setReason] = useState("");
  const [until, setUntil] = useState("");
  const [windowClosed, setWindowClosed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const untilRequired = windowClosed || isPastInLagos(assessmentEndDateTime);

  const submit = () => {
    if (!student) return;
    if (untilRequired && !until) {
      setError("Choose a date and time the student can start the retake until.");
      return;
    }
    if (until && until <= nowInLagos()) {
      setError("The deadline must be in the future (Lagos time).");
      return;
    }
    setError(null);
    grant.mutate(
      {
        assessmentId,
        studentId: student.studentId,
        reason: reason.trim(),
        endDateTime: until ? toApiDateTime(until) : undefined,
      },
      {
        onSuccess: (result) => {
          setOpen(false);
          onGranted(result, student.studentName);
        },
        onError: (err) => {
          const e = err as { message?: string; errorCode?: string } | undefined;
          const msg = e?.message ?? "Failed to allow retake";
          if (e?.errorCode === "CBT_WINDOW_CLOSED") {
            setWindowClosed(true);
            setError(msg);
            return;
          }
          toast({ title: msg, type: "error" });
          if (e?.errorCode === "CBT_ATTEMPT_OPEN") setOpen(false);
        },
      },
    );
  };

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-[var(--color-text-muted)]">
        {student?.studentName} will get a new attempt and sign in with their PIN. Their
        earlier attempt stays on record.
      </p>

      <div className="space-y-1.5">
        <Label htmlFor="retake-reason">Reason (optional)</Label>
        <textarea
          id="retake-reason"
          value={reason}
          maxLength={MAX_REASON}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          className="w-full rounded-md border border-[var(--color-border-default)] bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue-500)]"
          placeholder="e.g. Student lost connection during the test"
        />
        <div className="text-right text-xs text-[var(--color-text-muted)]">
          {reason.length}/{MAX_REASON}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="retake-until">
          Allow until (Lagos time){untilRequired ? " *" : " (optional)"}
        </Label>
        <input
          id="retake-until"
          type="datetime-local"
          value={until}
          min={nowInLagos()}
          onChange={(e) => setUntil(e.target.value)}
          className="h-9 w-full rounded-md border border-[var(--color-border-default)] bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue-500)]"
        />
        {untilRequired && (
          <p className="text-xs text-[var(--color-text-muted)]">
            The test&apos;s window has ended, so a deadline is required.
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => setOpen(false)}
          disabled={grant.isPending}
        >
          Cancel
        </Button>
        <Button type="button" onClick={submit} disabled={grant.isPending}>
          {grant.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
          Allow retake
        </Button>
      </div>
    </div>
  );
};

// ─── Dialog ───────────────────────────────────────────────────────────────────

export const AllowRetakeDialog = ({
  open,
  setOpen,
  ...rest
}: AllowRetakeDialogProps) => {
  const isMobile = useIsMobile();
  // Keyed on the student so form state resets for each new request.
  const bodyKey = `${rest.student?.studentId ?? "none"}-${open}`;

  if (isMobile) {
    return (
      <MobileDrawer open={open} setIsOpen={setOpen} title="Allow retake">
        {open && <Body key={bodyKey} setOpen={setOpen} {...rest} />}
      </MobileDrawer>
    );
  }

  return (
    <Modal open={open} setOpen={setOpen} title="Allow retake" showFooter={false}>
      {open && <Body key={bodyKey} setOpen={setOpen} {...rest} />}
    </Modal>
  );
};
