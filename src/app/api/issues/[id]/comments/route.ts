import { NextResponse } from "next/server";
import { z } from "zod";
import { addComment } from "@/db/store";

const CreateCommentSchema = z.object({
  authorId: z.string().min(1).max(40),
  body: z.string().min(1).max(2000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = CreateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid comment" }, { status: 400 });
    }
    const comment = await addComment(id, parsed.data.authorId, parsed.data.body);
    if (!comment) {
      return NextResponse.json({ error: "Issue not found" }, { status: 404 });
    }
    return NextResponse.json({ comment }, { status: 201 });
  } catch (err) {
    console.error("POST /api/issues/[id]/comments failed:", err);
    return NextResponse.json({ error: "Failed to post comment" }, { status: 500 });
  }
}
