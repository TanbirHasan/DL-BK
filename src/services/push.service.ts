import prisma from "../lib/prisma.js";
import webpush from "../lib/webPush.js";
import type { SubscribeInput } from "../validators/push.validator.js";

export const subscribe = async (userId: string, input: SubscribeInput) => {
  return prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    update: { userId, p256dh: input.keys.p256dh, auth: input.keys.auth },
    create: {
      userId,
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
    },
  });
};

export const unsubscribe = async (userId: string, endpoint: string) => {
  await prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
};

interface NotificationPayload {
  title: string;
  body: string;
  url?: string;
}

/**
 * Sends a push notification to every subscription a user has registered
 * (they may have multiple devices/browsers). Subscriptions the push service
 * reports as gone (expired or revoked) are cleaned up automatically.
 */
export const sendToUser = async (userId: string, payload: NotificationPayload) => {
  const subscriptions = await prisma.pushSubscription.findMany({ where: { userId } });

  await Promise.all(
    subscriptions.map(async (subscription) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: { p256dh: subscription.p256dh, auth: subscription.auth },
          },
          JSON.stringify(payload)
        );
      } catch (err) {
        const statusCode = (err as { statusCode?: number }).statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await prisma.pushSubscription.delete({ where: { id: subscription.id } }).catch(() => {});
        } else {
          console.error(`Failed to send push notification to ${subscription.endpoint}:`, err);
        }
      }
    })
  );
};
