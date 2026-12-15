"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { createStudentSession } from "@/lib/auth-session";
import { roomCodeKey } from "@/lib/room-code";
import type {
  ApiOpenAssessment,
  OpenAssessmentKind,
} from "@/types/student-api";

interface Props {
  token: string;
  items: ApiOpenAssessment[];
}

const BUTTON_LABEL: Record<OpenAssessmentKind, string> = {
  START: "Start",
  RESUME: "Continue",
  RETAKE: "Start retake",
};

const ROOM_CODE_LENGTH = 5;

export const OpenAssessmentPicker = ({ token, items }: Props) => {
  const [selected, setSelected] = useState<ApiOpenAssessment | null>(null);
  const [roomCode, setRoomCode] = useState("");
  const [isPending, setIsPending] = useState(false);

  const needsRoomCode = (item: ApiOpenAssessment) =>
    item.roomCodeRequired && item.kind !== "RESUME";

  const go = async (item: ApiOpenAssessment, code?: string) => {
    setIsPending(true);
    if (code) sessionStorage.setItem(roomCodeKey(item.assessmentId), code);
    await createStudentSession(token, `/student/cbt/${item.assessmentId}`);
  };

  const handlePick = (item: ApiOpenAssessment) => {
    if (needsRoomCode(item)) {
      setSelected(item);
      setRoomCode("");
      return;
    }
    go(item);
  };

  if (selected) {
    return (
      <div className="w-full space-y-5">
        <div>
          <h2 className="text-text-default text-base font-semibold">
            {selected.name}
          </h2>
          <p className="text-text-muted mt-1 text-sm">
            Enter the room code your invigilator wrote on the board.
          </p>
        </div>
        <Input
          autoFocus
          value={roomCode}
          maxLength={ROOM_CODE_LENGTH}
          onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
          placeholder="Room code"
          className="bg-bg-input-soft! border-none text-center text-lg tracking-widest uppercase"
        />
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            disabled={isPending}
            onClick={() => setSelected(null)}
          >
            Back
          </Button>
          <Button
            className="flex-1"
            disabled={isPending || roomCode.trim().length === 0}
            onClick={() => go(selected, roomCode.trim())}
          >
            {isPending && <Spinner className="text-text-white-default" />}
            {BUTTON_LABEL[selected.kind]}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div>
        <h2 className="text-text-default text-base font-semibold">
          Choose an assessment
        </h2>
        <p className="text-text-muted mt-1 text-sm">
          You have more than one assessment open right now.
        </p>
      </div>
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.assessmentId}
            className="border-border-default flex items-center justify-between gap-3 rounded-lg border p-3"
          >
            <div className="min-w-0">
              <p className="text-text-default truncate text-sm font-medium">
                {item.name}
              </p>
              <p className="text-text-muted truncate text-xs capitalize">
                {item.subjectName?.toLowerCase()} · {item.durationMinutes} mins
                · {format(new Date(item.startDateTime), "PP p")}
              </p>
            </div>
            <Button
              size="sm"
              disabled={isPending}
              onClick={() => handlePick(item)}
            >
              {BUTTON_LABEL[item.kind]}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
};
