import crypto from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  Payment,
  ResourcePurchase,
  Webinar,
  WebinarNotification,
  WebinarRegistration,
} from "./models.js";
import { reconcileWebinarPayment } from "./payments.js";

afterEach(() => {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_MODE;
  delete process.env.NODE_ENV;
  vi.restoreAllMocks();
});

describe("webinar payment verification", () => {
  it("rejects an invalid checkout signature before calling Razorpay", async () => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_webinar";
    process.env.RAZORPAY_KEY_SECRET = "webinar-test-secret";
    const fetch = vi.spyOn(globalThis, "fetch");

    await expect(
      reconcileWebinarPayment("pay_test_1", "order_test_1", "invalid", 49900),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("confirms captured amount and currency before creating attendee notifications", async () => {
    const secret = "webinar-test-secret";
    process.env.RAZORPAY_KEY_ID = "rzp_test_webinar";
    process.env.RAZORPAY_KEY_SECRET = secret;
    process.env.RAZORPAY_MODE = "test";
    const orderId = "order_test_webinar";
    const paymentId = "pay_test_webinar";
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const registration = {
      _id: "registration-1",
      status: "VERIFIED",
      webinar: "webinar-1",
      amountPaise: 49900,
    };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: paymentId,
          order_id: orderId,
          amount: 49900,
          currency: "INR",
          status: "captured",
        }),
        { status: 200 },
      ),
    );
    vi.spyOn(Payment, "findOneAndUpdate").mockResolvedValue(null as never);
    vi.spyOn(Payment, "findOne").mockResolvedValue(null as never);
    vi.spyOn(ResourcePurchase, "findOneAndUpdate").mockResolvedValue(null as never);
    vi.spyOn(ResourcePurchase, "findOne").mockResolvedValue(null as never);
    const registrationUpdate = vi
      .spyOn(WebinarRegistration, "findOneAndUpdate")
      .mockResolvedValue(registration as never);
    vi.spyOn(WebinarRegistration, "findById").mockResolvedValue(registration as never);
    vi.spyOn(Webinar, "findById").mockResolvedValue({
      _id: "webinar-1",
      startsAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      durationMinutes: 60,
      scheduleVersion: 0,
      published: true,
    } as never);
    const notificationUpsert = vi
      .spyOn(WebinarNotification, "updateOne")
      .mockResolvedValue({ acknowledged: true } as never);

    await reconcileWebinarPayment(paymentId, orderId, signature, 49900);

    expect(registrationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ orderId, amountPaise: 49900, currency: "INR" }),
      expect.objectContaining({
        $set: expect.objectContaining({ status: "VERIFIED", paymentId }),
      }),
      expect.any(Object),
    );
    expect(notificationUpsert).toHaveBeenCalledTimes(3);
    expect(notificationUpsert.mock.calls.map(([filter]) => filter)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "PURCHASE_CONFIRMED" }),
        expect.objectContaining({ type: "ONE_DAY_BEFORE" }),
        expect.objectContaining({ type: "FIVE_MINUTES_BEFORE" }),
      ]),
    );
  });

  it("rejects mismatched payment amounts without verifying the registration", async () => {
    const secret = "webinar-test-secret";
    process.env.RAZORPAY_KEY_ID = "rzp_test_webinar";
    process.env.RAZORPAY_KEY_SECRET = secret;
    process.env.RAZORPAY_MODE = "test";
    const orderId = "order_test_webinar";
    const paymentId = "pay_test_webinar";
    const signature = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          id: paymentId,
          order_id: orderId,
          amount: 100,
          currency: "INR",
          status: "captured",
        }),
        { status: 200 },
      ),
    );
    const registrationUpdate = vi.spyOn(WebinarRegistration, "findOneAndUpdate");

    await expect(
      reconcileWebinarPayment(paymentId, orderId, signature, 49900),
    ).rejects.toMatchObject({ status: 400 });
    expect(registrationUpdate).not.toHaveBeenCalled();
  });
});
