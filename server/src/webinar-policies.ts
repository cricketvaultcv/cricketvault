const oneDayMs = 24 * 60 * 60 * 1000;
const fiveMinutesMs = 5 * 60 * 1000;

export type WebinarStatus = "ACTIVE" | "EXPIRED";

export function getWebinarStatus(
  startsAt: Date,
  durationMinutes: number,
  now = new Date(),
): WebinarStatus {
  return now.getTime() < startsAt.getTime() + durationMinutes * 60_000
    ? "ACTIVE"
    : "EXPIRED";
}

export function canAccessWebinarJoinLink(
  startsAt: Date,
  durationMinutes: number,
  now = new Date(),
) {
  const startsAtMs = startsAt.getTime();
  return (
    now.getTime() >= startsAtMs - fiveMinutesMs &&
    now.getTime() < startsAtMs + durationMinutes * 60_000
  );
}

export function getWebinarReminderTimes(startsAt: Date) {
  const startsAtMs = startsAt.getTime();
  return {
    oneDayBefore: new Date(startsAtMs - oneDayMs),
    fiveMinutesBefore: new Date(startsAtMs - fiveMinutesMs),
  };
}

export function formatWebinarDateTime(startsAt: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(startsAt);
}
