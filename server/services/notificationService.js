import { prisma } from "../db.js";
import { emitMerchantEvent } from "../realtime.js";

export async function createNotification({ type, title, message, data }) {
  const notification = await prisma.notification.create({
    data: { type, title, message, data: data ?? undefined },
  });
  emitMerchantEvent("notification", notification);
  return notification;
}
