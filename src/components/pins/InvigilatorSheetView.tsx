"use client";

import { use } from "react";
import { format } from "date-fns";
import { Download, Loader2, Printer, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { toast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useClearRoomCode,
  useExportInvigilatorSheet,
  useGetInvigilatorSheet,
  useRotateRoomCode,
} from "@/hooks/queryHooks/usePins";
import { downloadBlob } from "@/lib/download";
import type { InvigilatorAttemptStatus } from "@/types/pins";

interface Props {
  params: Promise<{
    classId: string;
    subjectId: string;
    assessmentId: string;
  }>;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<string, string> = {
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  PENDING: "Pending marking",
  NOT_STARTED: "Retake granted",
};

const statusLabel = (s: InvigilatorAttemptStatus) =>
  s ? (STATUS_LABEL[s] ?? s) : "Not started";

const errorMessage = (error: unknown, fallback: string): string =>
  (error as { message?: string } | null | undefined)?.message ?? fallback;

const fmt = (iso: string | null) => (iso ? format(new Date(iso), "PPp") : "—");

// ─── Component ────────────────────────────────────────────────────────────────

export const InvigilatorSheetView = ({ params }: Props) => {
  const { assessmentId: assessmentIdStr } = use(params);
  const assessmentId = Number(assessmentIdStr);

  const { data: sheet, isLoading, isError, error } =
    useGetInvigilatorSheet(assessmentId);
  const exportMutation = useExportInvigilatorSheet(assessmentId);
  const rotate = useRotateRoomCode(assessmentId);
  const clear = useClearRoomCode(assessmentId);

  const handleExport = () =>
    exportMutation.mutate(undefined, {
      onSuccess: (blob) =>
        downloadBlob(blob, `invigilator-sheet-${assessmentId}.xlsx`),
      onError: (e) =>
        toast({ title: errorMessage(e, "Failed to export"), type: "error" }),
    });

  const handleRotate = () =>
    rotate.mutate(undefined, {
      onError: (e) =>
        toast({
          title: errorMessage(e, "Failed to set room code"),
          type: "error",
        }),
    });

  const handleClear = () =>
    clear.mutate(undefined, {
      onError: (e) =>
        toast({
          title: errorMessage(e, "Failed to turn off room code"),
          type: "error",
        }),
    });

  if (isLoading) {
    return (
      <div className="flex justify-center px-6 py-12">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--color-icon-default-muted)]" />
      </div>
    );
  }

  if (isError || !sheet) {
    return (
      <div className="px-6 py-12">
        <EmptyState
          title="Could not load the invigilator sheet"
          description={errorMessage(error, "Please try again.")}
        />
      </div>
    );
  }

  const busy = rotate.isPending || clear.isPending;

  return (
    <div className="px-4 py-5 md:px-6 md:py-6">
      <div className="print:hidden">
        <PageHeader
          title="Invigilator sheet"
          subtitle={sheet.assessmentName}
          showBack
          right={
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={handleExport}
                disabled={exportMutation.isPending}
              >
                {exportMutation.isPending ? (
                  <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="mr-1 h-3.5 w-3.5" />
                )}
                Export Excel
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="mr-1 h-3.5 w-3.5" />
                Print
              </Button>
            </>
          }
        />
      </div>

      {/* Print heading */}
      <div className="mt-4">
        <h2 className="text-lg font-semibold text-[var(--color-text-default)]">
          {sheet.assessmentName}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">
          {sheet.subjectName} · {sheet.className}
        </p>
        <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-[var(--color-text-muted)]">Starts</dt>
            <dd className="font-medium">{fmt(sheet.startDateTime)}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Entry closes</dt>
            <dd className="font-medium">{fmt(sheet.entryClosesAt)}</dd>
          </div>
          <div>
            <dt className="text-[var(--color-text-muted)]">Duration</dt>
            <dd className="font-medium">{sheet.durationMinutes} minutes</dd>
          </div>
        </dl>
      </div>

      {/* Room code */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--color-border-default)] px-4 py-3">
        <div>
          <p className="text-xs text-[var(--color-text-muted)]">Room code</p>
          {sheet.roomCode ? (
            <p className="font-mono text-3xl font-bold tracking-widest">
              {sheet.roomCode}
            </p>
          ) : (
            <p className="text-sm text-[var(--color-text-muted)]">
              Not in use. Students start with their PIN only.
            </p>
          )}
        </div>
        <div className="flex gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRotate}
            disabled={busy}
          >
            {rotate.isPending ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
            )}
            {sheet.roomCode ? "New code" : "Turn on room code"}
          </Button>
          {sheet.roomCode && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleClear}
              disabled={busy}
            >
              {clear.isPending && (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              )}
              Turn off
            </Button>
          )}
        </div>
      </div>

      {/* Students */}
      <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--color-border-default)]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>S/N</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Admission number</TableHead>
              <TableHead>Arm</TableHead>
              <TableHead>PIN</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(sheet.students ?? []).map((s, i) => (
              <TableRow key={s.studentId}>
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{s.studentName}</TableCell>
                <TableCell>{s.admissionNumber}</TableCell>
                <TableCell>{s.armName}</TableCell>
                <TableCell className="font-mono font-semibold tracking-widest">
                  {s.pin}
                </TableCell>
                <TableCell>{statusLabel(s.attemptStatus)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};
