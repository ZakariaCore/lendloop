import { v } from "convex/values";

export const CATEGORIES = v.union(
  v.literal("power-tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("other"),
);

export const CONDITIONS = v.union(
  v.literal("like-new"),
  v.literal("good"),
  v.literal("fair"),
);

export const NAME_MAX = 80;
export const DESCRIPTION_MAX = 500;

export function validateText(name: string, description: string) {
  if (name.trim().length < 1 || name.length > NAME_MAX) {
    throw new Error("INVALID_NAME");
  }
  if (description.length > DESCRIPTION_MAX) {
    throw new Error("INVALID_DESCRIPTION");
  }
}
