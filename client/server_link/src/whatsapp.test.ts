import { afterEach, describe, expect, it, vi } from "vitest";
import { sendWhatsAppTemplateMessage } from "./whatsapp.js";

afterEach(() => {
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  delete process.env.WHATSAPP_GRAPH_API_VERSION;
  delete process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  vi.restoreAllMocks();
});

describe("WhatsApp Business delivery", () => {
  it("sends an approved template using the configured Cloud API credentials", async () => {
    process.env.WHATSAPP_ACCESS_TOKEN = "test-access-token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
    process.env.WHATSAPP_GRAPH_API_VERSION = "v23.0";
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ messages: [{ id: "wamid.test" }] }), {
        status: 200,
      }),
    );

    await sendWhatsAppTemplateMessage("+919876543210", {
      name: "webinar_day_before",
      parameters: ["Spin bowling", "10 Jan 2027, 3:30 pm"],
    });

    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0][0]).toBe(
      "https://graph.facebook.com/v23.0/1234567890/messages",
    );
    expect(fetch.mock.calls[0][1]?.headers).toMatchObject({
      Authorization: "Bearer test-access-token",
    });
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toMatchObject({
      messaging_product: "whatsapp",
      to: "919876543210",
      type: "template",
      template: {
        name: "webinar_day_before",
        components: [{
          type: "body",
          parameters: [
            { type: "text", text: "Spin bowling" },
            { type: "text", text: "10 Jan 2027, 3:30 pm" },
          ],
        }],
      },
    });
  });

  it("rejects malformed recipient numbers before contacting Meta", async () => {
    const fetch = vi.spyOn(globalThis, "fetch");
    await expect(
      sendWhatsAppTemplateMessage("not-a-phone", {
        name: "webinar_day_before",
        parameters: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
