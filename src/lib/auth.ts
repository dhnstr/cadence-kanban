import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { Member } from "@/types/kanban";
import { MEMBERS } from "@/types/kanban";

export const SESSION_COOKIE = "cadence_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || "cadence-dev-session-secret-key";
}

export interface SessionUser extends Member {
  email?: string;
  isGuest?: boolean;
}

export function signSession(user: SessionUser): string {
  const payload = Buffer.from(JSON.stringify(user), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySession(token: string | undefined): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    const verified = verifySession(token);
    if (verified) return verified;
  } catch {
    // Fallback
  }
  return { ...MEMBERS[0], isGuest: true };
}
