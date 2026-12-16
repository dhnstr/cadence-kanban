import { NextResponse } from "next/server";
import { z } from "zod";
import { MEMBERS } from "@/types/kanban";
import { SESSION_COOKIE, signSession, type SessionUser } from "@/lib/auth";

const AuthSchema = z.union([
  z.object({
    mode: z.literal("preset"),
    memberId: z.string().min(1),
  }),
  z.object({
    mode: z.literal("custom"),
    name: z.string().min(2).max(40),
    email: z.string().email().max(80),
    role: z.string().min(2).max(32),
  }),
]);

const AVATAR_COLORS = ["#2563EB", "#4F46E5", "#0D9488", "#D97706", "#DC2626"];

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AuthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 400 });
    }

    let user: SessionUser;
    if (parsed.data.mode === "preset") {
      const { memberId } = parsed.data;
      const found = MEMBERS.find((m) => m.id === memberId);
      if (!found) {
        return NextResponse.json({ error: "Member not found" }, { status: 404 });
      }
      user = { ...found, isGuest: false };
    } else {
      const cleanName = parsed.data.name.trim();
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "user";
      const colorIdx = cleanName.length % AVATAR_COLORS.length;
      user = {
        id: `usr-${slug}`,
        name: cleanName,
        email: parsed.data.email.trim(),
        initials: makeInitials(cleanName),
        role: parsed.data.role.trim(),
        color: AVATAR_COLORS[colorIdx],
        isGuest: false,
      };
    }

    const token = signSession(user);
    const res = NextResponse.json({ user });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to sign in" }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
