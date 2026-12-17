import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createIssue,
  deleteAllIssues,
  deleteIssuesBulk,
  listIssues,
} from "@/db/store";

const CreateSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(4000).optional(),
  status: z.enum(["backlog", "in_progress", "in_review", "done"]).optional(),
  priority: z.enum(["urgent", "high", "medium", "low"]).optional(),
  tag: z.string().min(1).max(24).optional(),
  teamId: z.enum(["core", "api", "design"]).optional(),
  assigneeId: z.string().min(1).max(40).optional(),
  blockedByKey: z.string().nullable().optional(),
  dueLabel: z.string().max(24).optional(),
});

export async function GET() {
  try {
    const data = await listIssues();
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/issues failed:", err);
    return NextResponse.json({ error: "Failed to load issues" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid issue payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const issue = await createIssue(parsed.data);
    return NextResponse.json({ issue }, { status: 201 });
  } catch (err) {
    console.error("POST /api/issues failed:", err);
    return NextResponse.json({ error: "Failed to create issue" }, { status: 500 });
  }
}

const BulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).optional(),
  all: z.boolean().optional(),
});

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const parsed = BulkDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid delete payload" }, { status: 400 });
    }
    if (parsed.data.all) {
      const deletedCount = await deleteAllIssues();
      return NextResponse.json({ deletedCount });
    }
    if (parsed.data.ids && parsed.data.ids.length > 0) {
      const deletedCount = await deleteIssuesBulk(parsed.data.ids);
      return NextResponse.json({ deletedCount });
    }
    return NextResponse.json({ deletedCount: 0 });
  } catch (err) {
    console.error("DELETE /api/issues failed:", err);
    return NextResponse.json({ error: "Failed to delete issues" }, { status: 500 });
  }
}
