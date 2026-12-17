import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteProvider, updateProvider } from "@/db/store";

const PatchProviderSchema = z.object({
  selectedModel: z.string().max(160).optional(),
  models: z.array(z.string().max(160)).max(2000).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = PatchProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid provider update" }, { status: 400 });
    }
    const provider = await updateProvider(id, parsed.data);
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    return NextResponse.json({ provider });
  } catch (err) {
    console.error("PATCH /api/providers/[id] failed:", err);
    return NextResponse.json({ error: "Failed to update provider" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ok = await deleteProvider(id);
    if (!ok) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/providers/[id] failed:", err);
    return NextResponse.json({ error: "Failed to delete provider" }, { status: 500 });
  }
}
