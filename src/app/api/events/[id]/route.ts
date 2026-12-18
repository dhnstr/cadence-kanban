import { NextResponse } from "next/server";
import { deleteEvent } from "@/db/store";
import { getSessionUser } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;
    const ok = await deleteEvent(id, user.id);
    if (!ok) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/events/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete event" }, { status: 500 });
  }
}
