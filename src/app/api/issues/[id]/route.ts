import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteIssue, updateIssue } from "@/db/store";

const PatchSchema = z.object({
  title: z.string().min(2).max(200).optional(),
  description: z.string().max(4000).optional(),
  status: z.enum(["backlog", "in_progress", "in_review", "done"]).optional(),
  priority: z.enum(["urgent", "high", "medium", "low"]).optional(),
  tag: z.string().min(1).max(24).optional(),
  teamId: z.enum(["core", "api", "design"]).optional(),
  assigneeId: z.string().min(1).max(40).optional(),
  blockedByKey: z.string().nullable().optional(),
  dueLabel: z.string().max(24).optional(),
  position: z.number().int().min(0).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const issue = await updateIssue(id, parsed.data);
    if (!issue) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    return NextResponse.json({ issue });
  } catch (err) {
    console.error("PATCH /api/issues/[id] failed:", err);
    return NextResponse.json({ error: "Failed to update issue" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ok = await deleteIssue(id);
    if (!ok) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/issues/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete issue" }, { status: 500 });
  }
}
