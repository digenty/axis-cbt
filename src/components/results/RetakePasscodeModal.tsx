"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/Modal";
import { MobileDrawer } from "@/components/MobileDrawer";
import { toast } from "@/components/common/Toast";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { GrantRetakeResult } from "@/types/question";

interface RetakePasscodeModalProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  studentName: string;
  result: GrantRetakeResult | null;
}

// `result.passcode` is the student's term PIN (the same one they use for every
// CBT paper this term), not a new per-assessment code.
const Body = ({
  studentName,
  result,
  setOpen,
}: Omit<RetakePasscodeModalProps, "open">) => {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(result.passcode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Could not copy. Select and copy it manually.", type: "error" });
    }
  };

  return (
    <div className="space-y-4 p-4">
      <p className="text-sm text-[var(--color-text-default)]">
        Retake granted for <span className="font-semibold">{studentName}</span>
        {result ? ` (attempt ${result.attemptNumber})` : ""}. They sign in with
        their PIN, the same one they use for every CBT paper this term.
      </p>

      <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--color-border-default)] bg-[var(--color-bg-card-subtle)] px-4 py-3">
        <span className="text-2xl font-bold tracking-widest text-[var(--color-text-default)]">
          {result?.passcode}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={copy}>
          {copied ? (
            <Check className="mr-1 h-4 w-4" />
          ) : (
            <Copy className="mr-1 h-4 w-4" />
          )}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>

      <p className="text-xs text-[var(--color-text-muted)]">
        {result?.availableUntil
          ? `Available until ${result.availableUntil.replace("T", " ").slice(0, 16)} (Lagos time).`
          : "No deadline set."}{" "}
      </p>

      <div className="flex justify-end">
        <Button type="button" onClick={() => setOpen(false)}>
          Done
        </Button>
      </div>
    </div>
  );
};

export const RetakePasscodeModal = ({
  open,
  setOpen,
  ...rest
}: RetakePasscodeModalProps) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <MobileDrawer open={open} setIsOpen={setOpen} title="Student's PIN">
        {open && <Body setOpen={setOpen} {...rest} />}
      </MobileDrawer>
    );
  }

  return (
    <Modal open={open} setOpen={setOpen} title="Student's PIN" showFooter={false}>
      {open && <Body setOpen={setOpen} {...rest} />}
    </Modal>
  );
};
