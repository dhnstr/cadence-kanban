import { NextResponse } from "next/server";
import { z } from "zod";
import { createEvent, listEvents } from "@/db/store";
import { getSessionUser } from "@/lib/auth";

const CreateEventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  type: z.enum(["meeting", "discussion", "focus", "deadline"]).optional(),
  location: z.string().max(200).optional(),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    const events = await listEvents(user.id);
    return NextResponse.json({ events });
  } catch (err) {
    console.error("GET /api/events failed:", err);
    return NextResponse.json({ error: "Failed to load events" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    const body = await request.json();
    const parsed = CreateEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid event payload" }, { status: 400 });
    }
    const event = await createEvent({
      userId: user.id,
      ...parsed.data,
    });
    return NextResponse.json({ event }, { status: 201 });
  } catch (err) {
    console.error("POST /api/events failed:", err);
    return NextResponse.json({ error: "Failed to create event" }, { status: 500 });
  }
}
