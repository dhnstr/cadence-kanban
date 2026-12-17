import { NextResponse } from "next/server";
import { z } from "zod";
import { createProvider, listProviders } from "@/db/store";

const CreateProviderSchema = z.object({
  name: z.string().min(1).max(60),
  baseUrl: z.string().url().refine((u) => /^https?:\/\//i.test(u), {
    message: "Base URL must start with http:// or https://",
  }),
  apiKey: z.string().max(400).default(""),
  selectedModel: z.string().max(160).default(""),
  models: z.array(z.string().max(160)).max(2000).default([]),
});

export async function GET() {
  try {
    const providers = await listProviders();
    return NextResponse.json({ providers });
  } catch (err) {
    console.error("GET /api/providers failed:", err);
    return NextResponse.json({ error: "Failed to load providers" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreateProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid provider settings", details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const provider = await createProvider(parsed.data);
    return NextResponse.json({ provider }, { status: 201 });
  } catch (err) {
    console.error("POST /api/providers failed:", err);
    return NextResponse.json({ error: "Failed to save provider" }, { status: 500 });
  }
}
