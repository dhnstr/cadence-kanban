import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createIssue,
  getRawProviderById,
  listProviders,
} from "@/db/store";

const TriageRequestSchema = z.object({
  rawText: z.string().min(3).max(8000),
  mode: z.enum(["preview", "apply"]).default("preview"),
  assigneeId: z.string().optional(),
  tasks: z
    .array(
      z.object({
        title: z.string().min(2).max(200),
        description: z.string().max(2000).default(""),
        status: z.enum(["backlog", "in_progress", "in_review", "done"]),
        priority: z.enum(["urgent", "high", "medium", "low"]),
        tag: z.string().min(1).max(24).default("Core"),
      })
    )
    .optional(),
});

const AiTaskSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(2000).optional().default(""),
  status: z
    .enum(["backlog", "in_progress", "in_review", "done"])
    .optional()
    .default("backlog"),
  priority: z
    .enum(["urgent", "high", "medium", "low"])
    .optional()
    .default("medium"),
  tag: z.string().min(1).max(24).optional().default("Core"),
});

const AiOutputSchema = z.object({
  tasks: z.array(AiTaskSchema).min(1).max(25),
});

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = TriageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter at least a few words of tasks to organize." },
        { status: 400 }
      );
    }

    // Apply pre-reviewed tasks directly to Postgres
    if (parsed.data.mode === "apply" && parsed.data.tasks?.length) {
      const created = [];
      for (const t of parsed.data.tasks) {
        const iss = await createIssue({
          title: t.title,
          description: t.description,
          status: t.status,
          priority: t.priority,
          tag: t.tag,
          assigneeId: parsed.data.assigneeId ?? "dhanu",
        });
        created.push(iss);
      }
      return NextResponse.json({ created }, { status: 201 });
    }

    const providers = await listProviders();
    const active = providers.find((p) => p.isActive) ?? providers[0];
    if (!active) {
      return NextResponse.json(
        {
          error:
            "No AI endpoint configured. Add a custom provider in Settings first.",
        },
        { status: 400 }
      );
    }
    if (!active.selectedModel) {
      return NextResponse.json(
        {
          error: `Select a default model for "${active.name}" in Settings first.`,
        },
        { status: 400 }
      );
    }

    const rawProvider = await getRawProviderById(active.id);
    if (!rawProvider) {
      return NextResponse.json(
        { error: "Active provider credentials not found." },
        { status: 404 }
      );
    }

    const base = rawProvider.baseUrl.replace(/\/+$/, "");
    const chatUrl = base.endsWith("/v1")
      ? `${base}/chat/completions`
      : `${base}/v1/chat/completions`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (rawProvider.apiKey) {
      headers.Authorization = `Bearer ${rawProvider.apiKey}`;
      headers["x-api-key"] = rawProvider.apiKey;
    }

    const systemPrompt = [
      "You are an expert engineering & productivity task organizer.",
      "The user will give you a messy, unstructured list of notes or tasks (possibly in Indonesian or English).",
      "Rewrite each item into a clear, concise, actionable task title (in the same language as the user), add a brief 1-sentence description if helpful, and classify each task into:",
      "- status: 'backlog' (not started / ideas), 'in_progress' (currently working on), 'in_review' (waiting review/testing), or 'done' (already finished)",
      "- priority: 'urgent' (broken/blocker/today), 'high', 'medium', or 'low'",
      "- tag: a short 1-word label (e.g. Bug, Auth, UI, API, Database, DevOps, Personal, Docs)",
      'Return ONLY valid JSON matching: {"tasks":[{"title":"...","description":"...","status":"backlog","priority":"medium","tag":"Core"}]}',
    ].join("\n");

    const aiRes = await fetch(chatUrl, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(25000),
      body: JSON.stringify({
        model: rawProvider.selectedModel,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: parsed.data.rawText },
        ],
      }),
    });

    if (!aiRes.ok) {
      const errText = await aiRes.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Provider returned HTTP ${aiRes.status}: ${errText.slice(0, 140)}`,
        },
        { status: 502 }
      );
    }

    const aiJson = (await aiRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = aiJson.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "Provider returned an empty response." },
        { status: 502 }
      );
    }

    const validated = AiOutputSchema.safeParse(extractJson(content));
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response was not valid task JSON. Try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      tasks: validated.data.tasks,
      providerName: rawProvider.name,
      model: rawProvider.selectedModel,
    });
  } catch (err) {
    console.error("POST /api/ai/triage failed:", err);
    return NextResponse.json(
      { error: "Failed to organize tasks with AI." },
      { status: 500 }
    );
  }
}
