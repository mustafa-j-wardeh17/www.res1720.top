"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowed } from "@/lib/auth/request";
import { requirePermission } from "@/lib/auth/session";
import { mailConfigured } from "@/lib/mail";
import { startAnnouncement } from "@/lib/mailing";
import { prisma } from "@/lib/prisma";
import { announcementSchema, type AnnouncementValues } from "@/lib/schemas/mailing";
import { refusal } from "./refusal";
import { silent, type Result } from "./result";

const idField = z.int().positive();

/** Email to every active subscriber, written in both languages. */
export async function sendAnnouncement(values: AnnouncementValues): Promise<Result<{ id?: number }>> {
  const user = await requirePermission("subscribers", "write");
  if (!(await allowed(["broadcast", `user:${user.id}`]))) return { error: "throttled" };
  const parsed = announcementSchema(silent).safeParse(values);
  if (!parsed.success) return { error: "invalid" };
  if (!mailConfigured()) return { error: "noMail" };

  const id = await startAnnouncement(parsed.data, user.id);
  revalidatePath("/[locale]/dashboard/subscribers", "page");
  return { id };
}

/** Takes an address off the list for good (it can sign up again). */
export async function deleteSubscriber(id: number): Promise<Result> {
  const user = await requirePermission("subscribers", "delete");
  if (!(await allowed(["adminWrite", `user:${user.id}`]))) return { error: "throttled" };
  if (!idField.safeParse(id).success) return { error: "invalid" };
  try {
    await prisma.subscriber.delete({ where: { id } });
  } catch (error) {
    return refusal(error);
  }
  revalidatePath("/[locale]/dashboard/subscribers", "page");
  return {};
}

/** Pauses or resumes one address without deleting it. */
export async function setSubscriberActive(id: number, active: boolean): Promise<Result> {
  const user = await requirePermission("subscribers", "edit");
  if (!(await allowed(["adminWrite", `user:${user.id}`]))) return { error: "throttled" };
  if (!idField.safeParse(id).success || typeof active !== "boolean") return { error: "invalid" };
  try {
    await prisma.subscriber.update({
      where: { id },
      data: active
        ? { status: "active", unsubscribedAt: null }
        : { status: "unsubscribed", unsubscribedAt: new Date() },
    });
  } catch (error) {
    return refusal(error);
  }
  revalidatePath("/[locale]/dashboard/subscribers", "page");
  return {};
}
