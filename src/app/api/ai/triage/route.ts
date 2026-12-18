import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createEvent,
  createIssue,
  deleteEventsBulk,
  deleteIssuesBulk,
  getRawProviderById,
  listCategories,
  listEvents,
  listIssues,
  listProviders,
  updateIssue,
} from "@/db/store";
import { getSessionUser } from "@/lib/auth";

const StatusEnum = z.enum(["backlog", "in_progress", "in_review", "done"]);
const PriorityEnum = z.enum(["urgent", "high", "medium", "low"]);

const CreateDraftSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().max(2000).optional().default(""),
  status: StatusEnum.optional().default("backlog"),
  priority: PriorityEnum.optional().default("medium"),
  tag: z.string().min(1).max(24).optional().default("Core"),
  dueLabel: z.string().max(24).optional(),
});

const UpdateDraftSchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1),
  title: z.string().min(2).max(200).optional(),
  status: StatusEnum.optional(),
  priority: PriorityEnum.optional(),
  tag: z.string().min(1).max(24).optional(),
  dueLabel: z.string().max(24).optional(),
});

const DeleteDraftSchema = z.object({
  id: z.string().min(1),
  key: z.string().min(1),
  title: z.string().optional().default(""),
});

const EventTypeEnum = z.enum(["meeting", "discussion", "focus", "deadline"]);

const EventDraftSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional().default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional().default("09:00"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional().default("10:00"),
  type: EventTypeEnum.optional().default("meeting"),
  location: z.string().max(200).optional().default(""),
});

const DeleteEventDraftSchema = z.object({
  id: z.string().min(1),
  title: z.string().optional().default(""),
  date: z.string().optional().default(""),
});

const TriageRequestSchema = z.object({
  rawText: z.string().min(1).max(8000),
  mode: z.enum(["preview", "apply"]).default("preview"),
  assigneeId: z.string().optional(),
  todayDate: z.string().optional(),
  creates: z.array(CreateDraftSchema).optional(),
  updates: z.array(UpdateDraftSchema).optional(),
  deletes: z.array(DeleteDraftSchema).optional(),
  events: z.array(EventDraftSchema).optional(),
  deleteEvents: z.array(DeleteEventDraftSchema).optional(),
});

const AiResponseSchema = z.object({
  reply: z.string().max(1000).optional().default(""),
  creates: z.array(CreateDraftSchema).max(25).optional().default([]),
  updates: z.array(UpdateDraftSchema).max(50).optional().default([]),
  deletes: z.array(DeleteDraftSchema).max(50).optional().default([]),
  events: z.array(EventDraftSchema).max(25).optional().default([]),
  deleteEvents: z.array(DeleteEventDraftSchema).max(25).optional().default([]),
});

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
  }
  return JSON.parse(candidate);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = TriageRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a message or task list." },
        { status: 400 }
      );
    }

    // Apply confirmed changes to Postgres
    if (parsed.data.mode === "apply") {
      const created = [];
      for (const c of parsed.data.creates ?? []) {
        const iss = await createIssue({
          title: c.title,
          description: c.description,
          status: c.status,
          priority: c.priority,
          tag: c.tag,
          dueLabel: c.dueLabel,
          assigneeId: parsed.data.assigneeId ?? "dhanu",
        });
        created.push(iss);
      }

      const updated = [];
      for (const u of parsed.data.updates ?? []) {
        const iss = await updateIssue(u.id, {
          ...(u.title ? { title: u.title } : {}),
          ...(u.status ? { status: u.status } : {}),
          ...(u.priority ? { priority: u.priority } : {}),
          ...(u.tag ? { tag: u.tag } : {}),
          ...(u.dueLabel ? { dueLabel: u.dueLabel } : {}),
        });
        if (iss) updated.push(iss);
      }

      const deleteIds = (parsed.data.deletes ?? []).map((d) => d.id);
      if (deleteIds.length > 0) {
        await deleteIssuesBulk(deleteIds);
      }

      const sessionUser = await getSessionUser();
      const createdEvents = [];
      for (const ev of parsed.data.events ?? []) {
        const createdEv = await createEvent({
          userId: sessionUser.id,
          title: ev.title,
          description: ev.description,
          date: ev.date,
          startTime: ev.startTime,
          endTime: ev.endTime,
          type: ev.type,
          location: ev.location,
        });
        createdEvents.push(createdEv);
      }

      const deleteEventIds = (parsed.data.deleteEvents ?? []).map((d) => d.id);
      if (deleteEventIds.length > 0) {
        await deleteEventsBulk(deleteEventIds, sessionUser.id);
      }

      return NextResponse.json(
        { created, updated, deletedIds: deleteIds, createdEvents, deletedEventIds: deleteEventIds },
        { status: 200 }
      );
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

    const sessionUser = await getSessionUser();
    const [{ issues: currentIssues }, categories, currentEvents] = await Promise.all([
      listIssues(),
      listCategories(sessionUser.id),
      listEvents(sessionUser.id),
    ]);
    const categoryNames = categories.map((c) => c.name);
    const todayIso = parsed.data.todayDate || new Date().toISOString().slice(0, 10);
    const boardSummary = currentIssues.map((i) => ({
      id: i.id,
      key: i.key,
      title: i.title,
      status: i.status,
      priority: i.priority,
      tag: i.tag,
      dueLabel: i.dueLabel,
    }));
    const calendarSummary = currentEvents.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      startTime: e.startTime,
      endTime: e.endTime,
      type: e.type,
      location: e.location,
    }));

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
      "You are Cadence AI Assistant, embedded inside a Kanban, Task & Calendar Workspace web app for general, personal, team, and project productivity.",
      "You help the user manage BOTH their Kanban board AND their Calendar schedule in Indonesian or English: creating & organizing messy task lists, updating existing tasks, deleting tasks, plotting meetings/discussions/focus blocks/deadlines into the Calendar, or answering questions/summarizing.",
      "",
      `Today's date (YYYY-MM-DD): ${todayIso}`,
      `Available Master Categories (prefer these for task 'tag'): ${JSON.stringify(categoryNames)}`,
      "Current tasks on the board (JSON):",
      JSON.stringify(boardSummary),
      "Current scheduled calendar events (JSON):",
      JSON.stringify(calendarSummary),
      "",
      "Rules:",
      "- Valid task statuses: 'backlog', 'in_progress', 'in_review', 'done'.",
      "- Valid task priorities: 'urgent', 'high', 'medium', 'low'.",
      "- Valid calendar event types: 'meeting', 'discussion', 'focus', 'deadline'.",
      "- If the user asks to schedule/plot a meeting, discussion, reminder, focus session, or deadline (e.g. 'besok jam 10 meeting', 'senin jam 14:00 diskusi'), compute the exact YYYY-MM-DD date relative to Today's date, 24h HH:mm startTime/endTime (default 1 hour if end not given), and put it in `events`.",
      "- If the user asks to cancel/remove a scheduled calendar event, put it in `deleteEvents` using its exact `id`, `title`, and `date`.",
      "- If the user asks to move/update/finish an existing task, put it in `updates` using its exact `id` and `key`.",
      "- If the user gives new tasks or a messy list, clean up the wording into clear actionable titles and put them in `creates`.",
      "- If the user asks to delete existing tasks, put them in `deletes` using their exact `id`, `key`, and `title`.",
      "- Always include a short, helpful `reply` summarizing what you understood.",
      'Return ONLY valid JSON matching: {"reply":"...","creates":[...],"updates":[...],"deletes":[...],"events":[...],"deleteEvents":[...]}',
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

    const validated = AiResponseSchema.safeParse(extractJson(content));
    if (!validated.success) {
      return NextResponse.json(
        { error: "AI response was not valid JSON. Try rephrasing." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      reply: validated.data.reply,
      creates: validated.data.creates,
      updates: validated.data.updates,
      deletes: validated.data.deletes,
      events: validated.data.events,
      deleteEvents: validated.data.deleteEvents,
      providerName: rawProvider.name,
      model: rawProvider.selectedModel,
    });
  } catch (err) {
    console.error("POST /api/ai/triage failed:", err);
    return NextResponse.json(
      { error: "Failed to run AI Assistant." },
      { status: 500 }
    );
  }
}
