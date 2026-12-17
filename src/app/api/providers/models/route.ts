import { NextResponse } from "next/server";
import { z } from "zod";
import { getRawProviderById } from "@/db/store";

const LoadModelsSchema = z.object({
  baseUrl: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//i.test(u), {
      message: "Base URL must start with http:// or https://",
    }),
  apiKey: z.string().max(400).optional(),
  providerId: z.string().optional(),
});

function extractModelIds(payload: unknown): string[] {
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;

  // OpenAI / OpenRouter / LiteLLM / vLLM format: { data: [{ id: "..." }] }
  if (Array.isArray(obj.data)) {
    return obj.data
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "id" in item) {
          return String((item as { id: unknown }).id);
        }
        return "";
      })
      .filter(Boolean);
  }

  // Ollama /api/tags or Gemini-like { models: [{ name | id }] }
  if (Array.isArray(obj.models)) {
    return obj.models
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const m = item as Record<string, unknown>;
          return String(m.id ?? m.name ?? "");
        }
        return "";
      })
      .filter(Boolean);
  }

  if (Array.isArray(payload)) {
    return payload
      .map((item) => (typeof item === "string" ? item : ""))
      .filter(Boolean);
  }

  return [];
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = LoadModelsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter a valid http(s) Base URL." },
        { status: 400 }
      );
    }

    let apiKey = parsed.data.apiKey?.trim() ?? "";
    if (!apiKey && parsed.data.providerId) {
      const stored = await getRawProviderById(parsed.data.providerId);
      if (stored) apiKey = stored.apiKey;
    }

    const base = parsed.data.baseUrl.trim().replace(/\/+$/, "");
    const candidates = [`${base}/models`];
    if (!base.endsWith("/v1")) {
      candidates.push(`${base}/v1/models`, `${base}/api/tags`);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "User-Agent": "Cadence-Kanban/1.0",
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
      headers["x-api-key"] = apiKey;
      headers["anthropic-version"] = "2023-06-01";
    }

    let lastStatus = 0;
    let lastError = "Could not reach endpoint.";

    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(10000),
        });
        lastStatus = res.status;
        if (!res.ok) {
          const text = await res.text().catch(() => "");
          lastError = `HTTP ${res.status} from ${url}${text ? `: ${text.slice(0, 100)}` : ""}`;
          continue;
        }
        const json = (await res.json()) as unknown;
        const models = Array.from(new Set(extractModelIds(json))).sort((a, b) =>
          a.localeCompare(b)
        );
        if (models.length === 0) {
          lastError = `Connected to ${url}, but no models were found in response.`;
          continue;
        }
        return NextResponse.json({ models, endpoint: url });
      } catch (err) {
        const e = err as Error & { cause?: { code?: string; message?: string } };
        const detail = e?.cause?.code || e?.cause?.message || e?.message || "Network error";
        lastError = `${detail} (${url})`;
      }
    }

    return NextResponse.json(
      { error: lastError, status: lastStatus || 502 },
      { status: lastStatus === 401 || lastStatus === 403 ? lastStatus : 502 }
    );
  } catch (err) {
    console.error("POST /api/providers/models failed:", err);
    return NextResponse.json(
      { error: "Failed to load models from endpoint" },
      { status: 500 }
    );
  }
}
