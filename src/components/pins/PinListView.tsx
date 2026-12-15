"use client";

import { useMemo, useState } from "react";
import { Download, Loader2, RefreshCw, Search } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { toast } from "@/components/common/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGetCbtOverview } from "@/hooks/queryHooks/useCbtOverview";
import {
  useExportPins,
  useGetPins,
  useRegeneratePin,
} from "@/hooks/queryHooks/usePins";
import { downloadBlob } from "@/lib/download";
import type { PinFilters, StudentCbtPin } from "@/types/pins";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ALL_ARMS = "all";

const errorMessage = (error: unknown, fallback: string): string =>
  (error as { message?: string } | null | undefined)?.message ?? fallback;

// ─── Component ────────────────────────────────────────────────────────────────

export const PinListView = () => {
  const [armValue, setArmValue] = useState(ALL_ARMS);
  const [search, setSearch] = useState("");
  const [regeneratingId, setRegeneratingId] = useState<number | null>(null);

  const { data: overview } = useGetCbtOverview();
  const arms = useMemo(() => overview?.data?.arms ?? [], [overview]);

  const filters = useMemo<PinFilters>(() => {
    const arm = arms.find((a) => String(a.armId) === armValue);
    if (!arm) return {};
    return {
      branchId: arm.branchId,
      classId: arm.classId,
      armId: arm.armId,
    };
  }, [arms, armValue]);

  const { data: pins = [], isLoading, isError, error } = useGetPins(filters);
  const exportMutation = useExportPins();
  const regenerate = useRegeneratePin();

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter(
      (p) =>
        p.studentName.toLowerCase().includes(q) ||
        p.admissionNumber.toLowerCase().includes(q),
    );
  }, [pins, search]);

  const handleExport = () =>
    exportMutation.mutate(filters, {
      onSuccess: (blob) => downloadBlob(blob, "student-cbt-pins.xlsx"),
      onError: (e) =>
        toast({ title: errorMessage(e, "Failed to export PINs"), type: "error" }),
    });

  const handleRegenerate = (pin: StudentCbtPin) => {
    const ok = window.confirm(
      `Generate a new PIN for ${pin.studentName}? Their current PIN will stop working.`,
    );
    if (!ok) return;
    setRegeneratingId(pin.studentId);
    regenerate.mutate(pin.studentId, {
      onSuccess: (res) =>
        toast({
          title: `New PIN for ${res.studentName}: ${res.pin}`,
          type: "success",
        }),
      onError: (e) =>
        toast({
          title: errorMessage(e, "Failed to regenerate PIN"),
          type: "error",
        }),
      onSettled: () => setRegeneratingId(null),
    });
  };

  return (
    <div className="px-4 py-5 md:px-6 md:py-6">
      <PageHeader
        title="Student PINs"
        showBack
        right={
          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            disabled={exportMutation.isPending || pins.length === 0}
          >
            {exportMutation.isPending ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="mr-1 h-3.5 w-3.5" />
            )}
            Export Excel
          </Button>
        }
      />
      <p className="mt-2 text-sm text-[var(--color-text-muted)]">
        Each student has one PIN for the whole term. They use it for every CBT
        paper.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-icon-default-muted)]" />
          <Input
            placeholder="Search name or admission number"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={armValue} onValueChange={setArmValue}>
          <SelectTrigger className="w-56">
            <SelectValue placeholder="All classes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_ARMS}>All classes</SelectItem>
            {arms.map((a) => (
              <SelectItem key={a.armId} value={String(a.armId)}>
                {a.displayName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--color-icon-default-muted)]" />
          </div>
        ) : isError ? (
          <EmptyState
            title="Could not load PINs"
            description={errorMessage(error, "Please try again.")}
          />
        ) : visible.length === 0 ? (
          <EmptyState title="No students found" />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--color-border-default)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Admission number</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>PIN</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((p) => (
                  <TableRow key={p.studentId}>
                    <TableCell className="font-medium">
                      {p.studentName}
                    </TableCell>
                    <TableCell>{p.admissionNumber}</TableCell>
                    <TableCell>
                      {p.className} {p.armName}
                    </TableCell>
                    <TableCell className="font-mono font-semibold tracking-widest">
                      {p.pin}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={regeneratingId === p.studentId}
                        onClick={() => handleRegenerate(p)}
                      >
                        {regeneratingId === p.studentId ? (
                          <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="mr-1 h-3.5 w-3.5" />
                        )}
                        Regenerate PIN
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
};
