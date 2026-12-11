type WhatsAppTemplate = {
  name: string;
  parameters: string[];
};

function getWhatsAppConfig() {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const graphApiVersion = process.env.WHATSAPP_GRAPH_API_VERSION?.trim();
  if (!accessToken || !phoneNumberId || !graphApiVersion) {
    throw Object.assign(
      new Error("WhatsApp Business delivery is not configured"),
      { status: 503 },
    );
  }
  if (!/^v\d+\.\d+$/.test(graphApiVersion)) {
    throw Object.assign(new Error("WhatsApp Graph API version is invalid"), {
      status: 503,
    });
  }
  return { accessToken, phoneNumberId, graphApiVersion };
}

export function assertWhatsAppWebinarTemplatesConfigured() {
  getWhatsAppConfig();
  const templates = [
    process.env.WHATSAPP_TEMPLATE_WEBINAR_PURCHASE,
    process.env.WHATSAPP_TEMPLATE_WEBINAR_DAY_BEFORE,
    process.env.WHATSAPP_TEMPLATE_WEBINAR_STARTING,
  ];
  if (
    templates.some(
      (template) => !template?.trim() || !/^[a-z0-9_]{1,512}$/.test(template.trim()),
    )
  ) {
    throw Object.assign(
      new Error("Approved WhatsApp webinar templates are not configured"),
      { status: 503 },
    );
  }
}

export async function sendWhatsAppTemplateMessage(
  phone: string,
  template: WhatsAppTemplate,
) {
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw Object.assign(new Error("WhatsApp recipient number is invalid"), {
      status: 400,
    });
  }
  if (!/^[a-z0-9_]{1,512}$/.test(template.name)) {
    throw Object.assign(new Error("WhatsApp template name is invalid"), {
      status: 503,
    });
  }
  const { accessToken, phoneNumberId, graphApiVersion } = getWhatsAppConfig();
  const response = await fetch(
    `https://graph.facebook.com/${graphApiVersion}/${encodeURIComponent(phoneNumberId)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: phone.slice(1),
        type: "template",
        template: {
          name: template.name,
          language: {
            code: process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en",
          },
          components: [
            {
              type: "body",
              parameters: template.parameters.map((text) => ({
                type: "text",
                text: text.slice(0, 1024),
              })),
            },
          ],
        },
      }),
    },
  );
  if (!response.ok) {
    console.error(JSON.stringify({
      level: "error",
      message: "WhatsApp Business template delivery failed",
      status: response.status,
    }));
    throw Object.assign(new Error("Unable to deliver WhatsApp notification"), {
      status: 502,
    });
  }
}
