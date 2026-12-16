import { NextResponse } from "next/server";
import { z } from "zod";
import { addSubtask, toggleSubtask } from "@/db/store";

const CreateSubtaskSchema = z.object({
  title: z.string().min(1).max(200),
});

const ToggleSubtaskSchema = z.object({
  subtaskId: z.string().min(1),
  done: z.boolean(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CreateSubtaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subtask" }, { status: 400 });
    }
    const subtask = await addSubtask(id, parsed.data.title);
    if (!subtask) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    return NextResponse.json({ subtask }, { status: 201 });
  } catch (err) {
    console.error("POST /api/issues/[id]/subtasks failed:", err);
    return NextResponse.json({ error: "Failed to add subtask" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ToggleSubtaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid subtask update" }, { status: 400 });
    }
    const ok = await toggleSubtask(id, parsed.data.subtaskId, parsed.data.done);
    if (!ok) {
      return NextResponse.json({ error: "Subtask not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("PATCH /api/issues/[id]/subtasks failed:", err);
    return NextResponse.json({ error: "Failed to toggle subtask" }, { status: 500 });
  }
}
