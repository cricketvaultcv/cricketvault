import { afterEach, describe, expect, it, vi } from "vitest";
import { Webinar, WebinarNotification, WebinarRegistration } from "./models.js";
import {
  buildEmailContent,
  queueWebinarNotifications,
} from "./webinar-notifications.js";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("webinar email content", () => {
  const details = {
    title: "Playing spin",
    coachName: "Coach A",
    role: "BATTING",
    description: "Reading length and footwork",
    startsAt: new Date("2027-01-10T10:00:00.000Z"),
    amountPaise: 49900,
    paymentId: "pay_test_1",
    joinLink: "https://zoom.us/j/123",
  };

  it("includes receipt details in purchase confirmation without the join link", () => {
    const email = buildEmailContent("PURCHASE_CONFIRMED", details);
    expect(email.subject).toContain("Playing spin");
    expect(email.text).toContain("pay_test_1");
    expect(email.text).toContain("₹499.00");
    expect(email.text).not.toContain(details.joinLink);
  });

  it("omits the join link from the one-day reminder and includes it in the five-minute reminder", () => {
    const dayBefore = buildEmailContent("ONE_DAY_BEFORE", details);
    const fiveMinutes = buildEmailContent("FIVE_MINUTES_BEFORE", details);
    expect(dayBefore.text).not.toContain(details.joinLink);
    expect(fiveMinutes.text).toContain(details.joinLink);
  });
});

describe("webinar notification scheduling", () => {
  it("keeps verified attendee reminders when a webinar is unpublished", async () => {
    const startsAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    vi.spyOn(WebinarRegistration, "findById").mockResolvedValue({
      _id: "registration-1",
      status: "VERIFIED",
      webinar: "webinar-1",
    } as never);
    vi.spyOn(Webinar, "findById").mockResolvedValue({
      _id: "webinar-1",
      published: false,
      startsAt,
      durationMinutes: 60,
      scheduleVersion: 2,
    } as never);
    const upsert = vi
      .spyOn(WebinarNotification, "updateOne")
      .mockResolvedValue({ acknowledged: true } as never);

    await queueWebinarNotifications("registration-1");

    expect(upsert).toHaveBeenCalledTimes(3);
    expect(upsert.mock.calls.map(([filter]) => filter)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "PURCHASE_CONFIRMED" }),
        expect.objectContaining({ type: "ONE_DAY_BEFORE" }),
        expect.objectContaining({ type: "FIVE_MINUTES_BEFORE" }),
      ]),
    );
  });
});
