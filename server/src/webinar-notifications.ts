import {
  User,
  Webinar,
  WebinarNotification,
  WebinarRegistration,
} from "./models.js";
import { sendEmail } from "./email.js";
import {
  canAccessWebinarJoinLink,
  formatWebinarDateTime,
  getWebinarReminderTimes,
} from "./webinar-policies.js";

type NotificationType =
  | "PURCHASE_CONFIRMED"
  | "ONE_DAY_BEFORE"
  | "FIVE_MINUTES_BEFORE";

type NotificationDetails = {
  title: string;
  coachName: string;
  role: string;
  description: string;
  startsAt: Date;
  joinLink?: string;
  paymentId?: string;
  amountPaise: number;
};

const roleLabels: Record<string, string> = {
  BATTING: "Batting",
  BOWLING: "Bowling",
  FIELDING: "Fielding",
  WICKETKEEPING: "Wicketkeeping",
  FITNESS: "Fitness",
  GENERAL: "General",
};

export function buildEmailContent(type: NotificationType, details: NotificationDetails) {
  const dateTime = formatWebinarDateTime(details.startsAt);
  const roleName = roleLabels[details.role] || details.role;
  if (type === "PURCHASE_CONFIRMED") {
    const paymentId = details.paymentId || "Free registration";
    const amount = details.amountPaise === 0
      ? "Free"
      : `₹${(details.amountPaise / 100).toFixed(2)}`;
    return {
      subject: `Webinar registration confirmed: ${details.title}`,
      text: [
        "Your CricketVault webinar registration is confirmed.",
        "",
        `Receipt / payment ID: ${paymentId}`,
        `Amount paid: ${amount}`,
        `Webinar: ${details.title}`,
        `Coach: ${details.coachName}`,
        `Focus area: ${roleName}`,
        `Date and time (IST): ${dateTime}`,
        `Description: ${details.description}`,
        "",
        "The Zoom meeting link will be emailed to you 5 minutes before the webinar starts.",
      ].join("\n"),
    };
  }
  if (type === "ONE_DAY_BEFORE") {
    return {
      subject: `Reminder: ${details.title} starts tomorrow`,
      text: [
        `This is a reminder that your webinar "${details.title}" with ${details.coachName} starts tomorrow.`,
        "",
        `Focus area: ${roleName}`,
        `Date and time (IST): ${dateTime}`,
        `Description: ${details.description}`,
        "",
        "The Zoom meeting link will be emailed to you 5 minutes before the webinar starts.",
      ].join("\n"),
    };
  }
  const zoomLinkText = details.joinLink ? `Zoom Link: ${details.joinLink}` : "Zoom link unavailable";
  return {
    subject: `Starting now: ${details.title} (Zoom Link Inside)`,
    text: [
      `Your webinar "${details.title}" with ${details.coachName} is starting now!`,
      "",
      `Date and time (IST): ${dateTime}`,
      ``,
      `Join the webinar using the official Zoom link below:`,
      zoomLinkText,
      ``,
      `See you in the session!`,
    ].join("\n"),
  };
}

async function queueNotification(
  registrationId: string,
  webinarId: string,
  type: NotificationType,
  scheduleVersion: number,
  scheduledAt: Date,
) {
  await WebinarNotification.updateOne(
    { registration: registrationId, type, scheduleVersion },
    {
      $setOnInsert: {
        registration: registrationId,
        webinar: webinarId,
        type,
        scheduleVersion,
        scheduledAt,
        status: "PENDING",
      },
    },
    { upsert: true },
  );
}

export async function queueWebinarNotifications(registrationId: string) {
  const registration = await WebinarRegistration.findById(registrationId);
  if (!registration || registration.status !== "VERIFIED") return;
  const webinar = await Webinar.findById(registration.webinar);
  if (!webinar) return;

  const now = new Date();
  const scheduleVersion = webinar.scheduleVersion ?? 0;
  await queueNotification(
    String(registration._id),
    String(webinar._id),
    "PURCHASE_CONFIRMED",
    0,
    now,
  );
  const reminders = getWebinarReminderTimes(webinar.startsAt);
  if (reminders.oneDayBefore > now) {
    await queueNotification(
      String(registration._id),
      String(webinar._id),
      "ONE_DAY_BEFORE",
      scheduleVersion,
      reminders.oneDayBefore,
    );
  }
  const webinarEndsAt = new Date(
    webinar.startsAt.getTime() + webinar.durationMinutes * 60_000,
  );
  if (webinarEndsAt > now) {
    await queueNotification(
      String(registration._id),
      String(webinar._id),
      "FIVE_MINUTES_BEFORE",
      scheduleVersion,
      reminders.fiveMinutesBefore > now ? reminders.fiveMinutesBefore : now,
    );
  }
}

export async function syncWebinarNotificationSchedule(webinarId: string) {
  const webinar = await Webinar.findById(webinarId);
  if (!webinar) return;
  const registrations = await WebinarRegistration.find({
    webinar: webinarId,
    status: "VERIFIED",
  }).select("_id");
  await WebinarNotification.updateMany(
    {
      webinar: webinarId,
      type: { $in: ["ONE_DAY_BEFORE", "FIVE_MINUTES_BEFORE"] },
      scheduleVersion: { $ne: webinar.scheduleVersion },
      status: { $in: ["PENDING", "FAILED"] },
    },
    { $set: { status: "CANCELLED" } },
  );
  await Promise.all(
    registrations.map((registration) =>
      queueWebinarNotifications(String(registration._id)),
    ),
  );
}

async function sendJob(job: {
  _id: unknown;
  registration: unknown;
  webinar: unknown;
  type: NotificationType;
  scheduleVersion: number;
  emailSentAt?: Date;
}) {
  const [registration, webinar] = await Promise.all([
    WebinarRegistration.findOne({
      _id: job.registration,
      status: "VERIFIED",
    }),
    Webinar.findById(job.webinar),
  ]);
  if (!registration || !webinar) {
    await WebinarNotification.updateOne(
      { _id: job._id },
      { $set: { status: "CANCELLED" }, $unset: { processingAt: 1 } },
    );
    return;
  }
  if (
    job.type !== "PURCHASE_CONFIRMED" &&
    job.scheduleVersion !== (webinar.scheduleVersion ?? 0)
  ) {
    await WebinarNotification.updateOne(
      { _id: job._id },
      { $set: { status: "CANCELLED" }, $unset: { processingAt: 1 } },
    );
    return;
  }

  const user = await User.findById(registration.user).select("name email");
  if (!user) {
    await WebinarNotification.updateOne(
      { _id: job._id },
      { $set: { status: "CANCELLED" }, $unset: { processingAt: 1 } },
    );
    return;
  }

  const now = new Date();
  const includeJoinLink =
    job.type === "FIVE_MINUTES_BEFORE" &&
    canAccessWebinarJoinLink(
      webinar.startsAt,
      webinar.durationMinutes,
      now,
    );
  if (
    job.type === "FIVE_MINUTES_BEFORE" &&
    now.getTime() >=
      webinar.startsAt.getTime() + webinar.durationMinutes * 60_000
  ) {
    await WebinarNotification.updateOne(
      { _id: job._id },
      { $set: { status: "CANCELLED" }, $unset: { processingAt: 1 } },
    );
    return;
  }
  if (
    job.type === "ONE_DAY_BEFORE" &&
    now.getTime() >= webinar.startsAt.getTime()
  ) {
    await WebinarNotification.updateOne(
      { _id: job._id },
      { $set: { status: "CANCELLED" }, $unset: { processingAt: 1 } },
    );
    return;
  }

  const details: NotificationDetails = {
    title: webinar.title,
    coachName: webinar.coachName,
    role: webinar.role,
    description: webinar.description,
    startsAt: webinar.startsAt,
    amountPaise: registration.amountPaise,
    ...(registration.paymentId ? { paymentId: registration.paymentId } : {}),
    ...(includeJoinLink ? { joinLink: webinar.zoomLink } : {}),
  };

  if (!job.emailSentAt) {
    const email = buildEmailContent(job.type, details);
    try {
      await sendEmail({
        to: user.email,
        subject: email.subject,
        text: `Hi ${user.name},\n\n${email.text}\n\nCricketVault`,
        html: `<p>Hi ${user.name.replace(/[&<>"']/g, "")},</p><pre style="font-family:sans-serif;white-space:pre-wrap;">${email.text.replace(/[&<>"']/g, "")}</pre><p>CricketVault</p>`,
      });
      await WebinarNotification.updateOne(
        { _id: job._id },
        { $set: { emailSentAt: new Date() } },
      );
    } catch (error) {
      const attempts = Number((job as { attempts?: number }).attempts || 1);
      const retryDelayMs = Math.min(60 * 60_000, 60_000 * 2 ** (attempts - 1));
      await WebinarNotification.updateOne(
        { _id: job._id },
        {
          $set: {
            status: "FAILED",
            nextAttemptAt: new Date(Date.now() + retryDelayMs),
            lastError: error instanceof Error ? error.message : "Email delivery failed",
          },
          $unset: { processingAt: 1 },
        },
      );
      console.error(JSON.stringify({
        level: "error",
        message: "Webinar notification email delivery failed",
        notificationId: String(job._id),
        type: job.type,
      }));
      return;
    }
  }

  await WebinarNotification.updateOne(
    { _id: job._id },
    {
      $set: { status: "SENT" },
      $unset: { processingAt: 1, nextAttemptAt: 1, lastError: 1 },
    },
  );
}

let workerStarted = false;
let workerBusy = false;

async function processDueNotifications() {
  if (workerBusy) return;
  workerBusy = true;
  try {
    const now = new Date();
    await WebinarNotification.updateMany(
      {
        status: "PROCESSING",
        processingAt: { $lt: new Date(now.getTime() - 5 * 60_000) },
      },
      { $set: { status: "FAILED", nextAttemptAt: now } },
    );

    for (let count = 0; count < 20; count += 1) {
      const job = await WebinarNotification.findOneAndUpdate(
        {
          status: { $in: ["PENDING", "FAILED"] },
          scheduledAt: { $lte: now },
          $or: [
            { nextAttemptAt: { $exists: false } },
            { nextAttemptAt: { $lte: now } },
          ],
        },
        {
          $set: { status: "PROCESSING", processingAt: now },
          $inc: { attempts: 1 },
        },
        { new: true, sort: { scheduledAt: 1 } },
      );
      if (!job) break;
      try {
        await sendJob(job);
      } catch (error) {
        const retryDelayMs = Math.min(
          60 * 60_000,
          60_000 * 2 ** Math.max(0, job.attempts - 1),
        );
        await WebinarNotification.updateOne(
          { _id: job._id },
          {
            $set: {
              status: "FAILED",
              nextAttemptAt: new Date(Date.now() + retryDelayMs),
              lastError: "Notification processing failed",
            },
            $unset: { processingAt: 1 },
          },
        );
        console.error(JSON.stringify({
          level: "error",
          message: "Unable to process webinar notification",
          notificationId: String(job._id),
          error: error instanceof Error ? error.message : "Unknown error",
        }));
      }
    }
  } finally {
    workerBusy = false;
  }
}

export function startWebinarNotificationWorker() {
  if (workerStarted) return;
  workerStarted = true;
  void processDueNotifications();
  setInterval(() => {
    void processDueNotifications();
  }, 30_000).unref();
}
