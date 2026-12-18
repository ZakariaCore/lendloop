import { v } from "convex/values";

export const LOAN_STATUS = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// Dates are YYYY-MM-DD, so string comparison matches calendar order.
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// Inclusive ranges overlap when each one starts before the other ends.
export function rangesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function validateRange(startDate: string, endDate: string) {
  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || startDate > endDate) {
    throw new Error("INVALID_DATES");
  }
  if (startDate < todayIso()) {
    throw new Error("START_IN_PAST");
  }
}
