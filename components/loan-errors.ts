// رسائل واضحة لأكواد الأخطاء القادمة من Convex.
// نبحث عن الكود داخل نص الخطأ، لأن Convex يضيف نصاً حوله.
const MESSAGES: Record<string, string> = {
  START_IN_PAST: "The start date cannot be in the past.",
  INVALID_DATES: "The end date must be on or after the start date.",
  OWN_TOOL: "You cannot borrow your own tool.",
  TOOL_UNAVAILABLE: "This tool is not available right now.",
  DATES_OVERLAP: "These dates overlap with an approved loan.",
  INVALID_STATUS: "This action is no longer possible for this request.",
  FORBIDDEN: "You are not allowed to do this.",
  NOT_FOUND: "This item no longer exists.",
  USER_NOT_SYNCED: "Your account is still being set up. Please try again in a moment.",
  UNAUTHENTICATED: "Please sign in first.",
};

export function friendlyLoanError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  for (const code of Object.keys(MESSAGES)) {
    if (message.includes(code)) return MESSAGES[code];
  }
  return "Something went wrong. Please try again.";
}

// أسماء الحالات للعرض.
export const LOAN_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  declined: "Declined",
  cancelled: "Cancelled",
  returned: "Returned",
};
