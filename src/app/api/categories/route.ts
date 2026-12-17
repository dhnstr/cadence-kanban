import { NextResponse } from "next/server";
import { z } from "zod";
import { createCategory, listCategories } from "@/db/store";
import { getSessionUser } from "@/lib/auth";

const CreateCategorySchema = z.object({
  name: z.string().min(1).max(32),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#52525B"),
});

export async function GET() {
  try {
    const user = await getSessionUser();
    const categories = await listCategories(user.id);
    return NextResponse.json({ categories });
  } catch (err) {
    console.error("GET /api/categories failed:", err);
    return NextResponse.json({ error: "Failed to load categories" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    const body = await request.json();
    const parsed = CreateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid category" }, { status: 400 });
    }
    const category = await createCategory({
      userId: user.id,
      name: parsed.data.name,
      color: parsed.data.color,
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    console.error("POST /api/categories failed:", err);
    return NextResponse.json(
      { error: "Category already exists or failed to save" },
      { status: 400 }
    );
  }
}
