// HMAC-SHA256 signing shared by Convex and n8n.
// Signed string: timestamp + "." + body. Same algorithm on the n8n side (Code node).

const encoder = new TextEncoder();

export const MAX_SKEW_MS = 5 * 60 * 1000;

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function signRequest(secret: string, timestamp: string, body: string) {
  return hmacHex(secret, `${timestamp}.${body}`);
}

// Constant-time comparison so the check does not leak how many characters matched.
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyRequest(args: {
  secret: string;
  timestamp: string | null;
  signature: string | null;
  body: string;
  nowMs: number;
}): Promise<boolean> {
  const { secret, timestamp, signature, body, nowMs } = args;
  if (!secret || !timestamp || !signature) return false;

  const sentAt = Number(timestamp);
  if (!Number.isFinite(sentAt) || Math.abs(nowMs - sentAt) > MAX_SKEW_MS) return false;

  const expected = await signRequest(secret, timestamp, body);
  return safeEqual(expected, signature);
}
