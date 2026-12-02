// The backend stores school-local (Lagos) timestamps with no zone, so anything the
// teacher types is treated as Lagos time no matter what the browser's clock says.

const LAGOS_TZ = "Africa/Lagos";

/** Current Lagos wall-clock time as `yyyy-MM-ddTHH:mm` (matches datetime-local). */
export const nowInLagos = (): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: LAGOS_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
};

/** `yyyy-MM-ddTHH:mm` -> `yyyy-MM-ddTHH:mm:ss` for the API. */
export const toApiDateTime = (local: string): string =>
  local.length === 16 ? `${local}:00` : local;

/** True when a zone-less Lagos timestamp is already behind Lagos "now". */
export const isPastInLagos = (dateTime: string | null | undefined): boolean => {
  if (!dateTime) return false;
  return dateTime.slice(0, 16) <= nowInLagos();
};
