// ─── Student PINs ─────────────────────────────────────────────────────────────

export interface StudentCbtPin {
  studentId: number;
  admissionNumber: string;
  studentName: string;
  className: string;
  armName: string;
  pin: string;
  generatedAt: string;
}

export interface PinFilters {
  branchId?: number;
  classId?: number;
  armId?: number;
}

// ─── Invigilator sheet ────────────────────────────────────────────────────────

export type InvigilatorAttemptStatus =
  | "IN_PROGRESS"
  | "COMPLETED"
  | "PENDING"
  | "NOT_STARTED"
  | null;

export interface InvigilatorStudent {
  studentId: number;
  admissionNumber: string;
  studentName: string;
  armName: string;
  pin: string;
  attemptStatus: InvigilatorAttemptStatus;
}

export interface InvigilatorSheet {
  assessmentId: number;
  assessmentName: string;
  subjectName: string;
  className: string;
  startDateTime: string;
  entryClosesAt: string | null;
  durationMinutes: number;
  roomCode: string | null;
  students: InvigilatorStudent[];
}

export interface RoomCodeResponse {
  assessmentId: number;
  roomCode: string | null;
  rotatedAt: string;
}
