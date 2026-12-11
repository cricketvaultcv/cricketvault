import { describe, expect, it } from "vitest";
import {
  canAccessWebinarJoinLink,
  formatWebinarDateTime,
  getWebinarReminderTimes,
  getWebinarStatus,
} from "./webinar-policies.js";

describe("webinar schedule policies", () => {
  const startsAt = new Date("2027-01-10T10:00:00.000Z");

  it("keeps a webinar active until its configured duration ends", () => {
    expect(getWebinarStatus(startsAt, 60, new Date("2027-01-10T10:59:59.999Z"))).toBe("ACTIVE");
    expect(getWebinarStatus(startsAt, 60, new Date("2027-01-10T11:00:00.000Z"))).toBe("EXPIRED");
  });

  it("unlocks the join link five minutes before start only through the end", () => {
    expect(canAccessWebinarJoinLink(startsAt, 60, new Date("2027-01-10T09:54:59.999Z"))).toBe(false);
    expect(canAccessWebinarJoinLink(startsAt, 60, new Date("2027-01-10T09:55:00.000Z"))).toBe(true);
    expect(canAccessWebinarJoinLink(startsAt, 60, new Date("2027-01-10T11:00:00.000Z"))).toBe(false);
  });

  it("calculates reminders from the event start and formats date/time in IST", () => {
    expect(getWebinarReminderTimes(startsAt)).toEqual({
      oneDayBefore: new Date("2027-01-09T10:00:00.000Z"),
      fiveMinutesBefore: new Date("2027-01-10T09:55:00.000Z"),
    });
    expect(formatWebinarDateTime(startsAt)).toContain("3:30 pm");
  });
});
