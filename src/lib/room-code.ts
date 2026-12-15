// The room code is asked once (login picker or start dialog) and kept only for
// this browser session so the runner can send it with the start call.
export const roomCodeKey = (assessmentId: number) =>
  `cbt_room_code_${assessmentId}`;
