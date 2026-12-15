import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearRoomCode,
  exportInvigilatorSheet,
  exportPins,
  getInvigilatorSheet,
  getPins,
  regeneratePin,
  rotateRoomCode,
} from "@/api/pins";
import type { PinFilters } from "@/types/pins";

// ─── Query key factory ────────────────────────────────────────────────────────

export const pinKeys = {
  list: (filters: PinFilters) => ["cbt-pins", filters] as const,
  invigilatorSheet: (assessmentId: number) =>
    ["assessments", assessmentId, "invigilator-sheet"] as const,
};

// ─── Student PINs ─────────────────────────────────────────────────────────────

export const useGetPins = (filters: PinFilters) =>
  useQuery({
    queryKey: pinKeys.list(filters),
    queryFn: () => getPins(filters),
    staleTime: 1000 * 60,
  });

export const useExportPins = () =>
  useMutation({ mutationFn: (filters: PinFilters) => exportPins(filters) });

export const useRegeneratePin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (studentId: number) => regeneratePin(studentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cbt-pins"] });
      qc.invalidateQueries({ predicate: (q) => q.queryKey.includes("invigilator-sheet") });
    },
  });
};

// ─── Invigilator sheet ────────────────────────────────────────────────────────

export const useGetInvigilatorSheet = (assessmentId: number) =>
  useQuery({
    queryKey: pinKeys.invigilatorSheet(assessmentId),
    queryFn: () => getInvigilatorSheet(assessmentId),
    enabled: !!assessmentId,
    staleTime: 0,
  });

export const useExportInvigilatorSheet = (assessmentId: number) =>
  useMutation({ mutationFn: () => exportInvigilatorSheet(assessmentId) });

// ─── Room code ────────────────────────────────────────────────────────────────

export const useRotateRoomCode = (assessmentId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => rotateRoomCode(assessmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: pinKeys.invigilatorSheet(assessmentId) });
      qc.invalidateQueries({ queryKey: ["assessments", assessmentId] });
    },
  });
};

export const useClearRoomCode = (assessmentId: number) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => clearRoomCode(assessmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: pinKeys.invigilatorSheet(assessmentId) });
      qc.invalidateQueries({ queryKey: ["assessments", assessmentId] });
    },
  });
};
