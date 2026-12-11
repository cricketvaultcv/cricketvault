import { afterEach, describe, expect, it, vi } from "vitest";
import { Webinar, WebinarNotification, WebinarRegistration } from "./models.js";
import {
  getWebinarTemplate,
  queueWebinarNotifications,
} from "./webinar-notifications.js";

afterEach(() => {
  delete process.env.WHATSAPP_TEMPLATE_WEBINAR_PURCHASE;
  delete process.env.WHATSAPP_TEMPLATE_WEBINAR_DAY_BEFORE;
  delete process.env.WHATSAPP_TEMPLATE_WEBINAR_STARTING;
  vi.restoreAllMocks();
});

describe("webinar WhatsApp templates", () => {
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
    process.env.WHATSAPP_TEMPLATE_WEBINAR_PURCHASE = "webinar_paid_confirmation";
    const template = getWebinarTemplate("PURCHASE_CONFIRMED", details);
    expect(template.name).toBe("webinar_paid_confirmation");
    expect(template.parameters).toContain("pay_test_1");
    expect(template.parameters).toContain("₹499.00");
    expect(template.parameters).not.toContain(details.joinLink);
  });

  it("omits the join link from the one-day reminder and includes it in the five-minute reminder", () => {
    process.env.WHATSAPP_TEMPLATE_WEBINAR_DAY_BEFORE = "webinar_day_before";
    process.env.WHATSAPP_TEMPLATE_WEBINAR_STARTING = "webinar_starting";
    const dayBefore = getWebinarTemplate("ONE_DAY_BEFORE", details);
    const fiveMinutes = getWebinarTemplate("FIVE_MINUTES_BEFORE", details);
    expect(dayBefore.parameters).not.toContain(details.joinLink);
    expect(fiveMinutes.parameters).toContain(details.joinLink);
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
