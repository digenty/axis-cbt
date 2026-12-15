import api from "@/lib/axios-auth";
import { call } from "@/lib/call";
import type {
  InvigilatorSheet,
  PinFilters,
  RoomCodeResponse,
  StudentCbtPin,
} from "@/types/pins";

// The backend wraps most responses as { data, message, status }; accept both.
const unwrap = <T>(res: T | { data: T }): T =>
  res && typeof res === "object" && !Array.isArray(res) && "data" in res
    ? (res as { data: T }).data
    : (res as T);

// ─── Student PINs ─────────────────────────────────────────────────────────────

export const getPins = (params: PinFilters) =>
  call<StudentCbtPin[] | { data: StudentCbtPin[] }>(() =>
    api.get("/api/cbt/pins", { params }),
  ).then(unwrap);

export const exportPins = (params: PinFilters) =>
  call<Blob>(() =>
    api.get("/api/cbt/pins/export", { params, responseType: "blob" }),
  );

export const regeneratePin = (studentId: number) =>
  call<StudentCbtPin | { data: StudentCbtPin }>(() =>
    api.post(`/api/cbt/pins/students/${studentId}/regenerate`),
  ).then(unwrap);

// ─── Invigilator sheet ────────────────────────────────────────────────────────

export const getInvigilatorSheet = (assessmentId: number) =>
  call<InvigilatorSheet | { data: InvigilatorSheet }>(() =>
    api.get(`/api/cbt/assessments/${assessmentId}/invigilator-sheet`),
  ).then(unwrap);

export const exportInvigilatorSheet = (assessmentId: number) =>
  call<Blob>(() =>
    api.get(`/api/cbt/assessments/${assessmentId}/invigilator-sheet/export`, {
      responseType: "blob",
    }),
  );

// ─── Room code ────────────────────────────────────────────────────────────────

export const rotateRoomCode = (assessmentId: number) =>
  call<RoomCodeResponse | { data: RoomCodeResponse }>(() =>
    api.post(`/api/cbt/assessments/${assessmentId}/room-code`),
  ).then(unwrap);

export const clearRoomCode = (assessmentId: number) =>
  call<RoomCodeResponse | { data: RoomCodeResponse }>(() =>
    api.delete(`/api/cbt/assessments/${assessmentId}/room-code`),
  ).then(unwrap);
