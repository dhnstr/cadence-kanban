import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { issuesTable, subtasksTable, commentsTable, providersTable, categoriesTable, eventsTable } from "./schema";
import { SEED_ISSUES } from "./seed";
import type {
  CalendarEvent,
  CategoryItem,
  Comment,
  EventType,
  Issue,
  IssuePriority,
  IssueStatus,
  PrState,
  ProviderConfig,
  Subtask,
  TeamId,
} from "@/types/kanban";

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "cadence.json");

let memoryIssues: Issue[] | null = null;

function cloneSeed(): Issue[] {
  return JSON.parse(JSON.stringify(SEED_ISSUES)) as Issue[];
}

function readLocalStore(): Issue[] {
  if (memoryIssues) return memoryIssues;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf8");
      memoryIssues = JSON.parse(raw) as Issue[];
      return memoryIssues;
    }
  } catch {
    // Fallback to in-memory on read-only environments
  }
  memoryIssues = cloneSeed();
  writeLocalStore(memoryIssues);
  return memoryIssues;
}

function writeLocalStore(issues: Issue[]): void {
  memoryIssues = issues;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(issues, null, 2), "utf8");
  } catch {
    // Serverless read-only fs: keep in-memory copy
  }
}

declare global {
  var __cadencePgPool: Pool | undefined;
}

function getPgDb() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;

  if (!globalThis.__cadencePgPool) {
    const isLocal = url.includes("localhost") || url.includes("127.0.0.1");
    globalThis.__cadencePgPool = new Pool({
      connectionString: url,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 5,
    });
  }
  return drizzle(globalThis.__cadencePgPool);
}

async function ensurePgSeeded(db: NonNullable<ReturnType<typeof getPgDb>>) {
  const existing = await db.select({ id: issuesTable.id }).from(issuesTable).limit(1);
  if (existing.length > 0) return;

  for (const issue of SEED_ISSUES) {
    await db.insert(issuesTable).values({
      id: issue.id,
      key: issue.key,
      title: issue.title,
      description: issue.description,
      status: issue.status,
      priority: issue.priority,
      tag: issue.tag,
      teamId: issue.teamId,
      assigneeId: issue.assigneeId,
      blockedByKey: issue.blockedByKey,
      prNumber: issue.prNumber,
      prState: issue.prState,
      dueLabel: issue.dueLabel,
      isDueToday: issue.isDueToday,
      position: issue.position,
    });
    for (const sub of issue.subtasks) {
      await db.insert(subtasksTable).values({
        id: sub.id,
        issueId: issue.id,
        title: sub.title,
        done: sub.done,
        position: sub.position,
      });
    }
    for (const cmt of issue.comments) {
      await db.insert(commentsTable).values({
        id: cmt.id,
        issueId: issue.id,
        authorId: cmt.authorId,
        body: cmt.body,
      });
    }
  }
}

export async function listIssues(): Promise<{ issues: Issue[]; storage: "postgres" | "local" }> {
  const db = getPgDb();
  if (!db) {
    const items = readLocalStore().slice().sort((a, b) => a.position - b.position);
    return { issues: items, storage: "local" };
  }

  const [rows, subs, cmts] = await Promise.all([
    db.select().from(issuesTable).orderBy(asc(issuesTable.position)),
    db.select().from(subtasksTable).orderBy(asc(subtasksTable.position)),
    db.select().from(commentsTable).orderBy(asc(commentsTable.createdAt)),
  ]);

  const issues: Issue[] = rows.map((r) => ({
    id: r.id,
    key: r.key,
    title: r.title,
    description: r.description,
    status: r.status as IssueStatus,
    priority: r.priority as IssuePriority,
    tag: r.tag,
    teamId: r.teamId as TeamId,
    assigneeId: r.assigneeId,
    blockedByKey: r.blockedByKey,
    prNumber: r.prNumber,
    prState: r.prState as PrState,
    dueLabel: r.dueLabel,
    isDueToday: r.isDueToday,
    position: r.position,
    subtasks: subs
      .filter((s) => s.issueId === r.id)
      .map((s) => ({
        id: s.id,
        issueId: s.issueId,
        title: s.title,
        done: s.done,
        position: s.position,
      })),
    comments: cmts
      .filter((c) => c.issueId === r.id)
      .map((c) => ({
        id: c.id,
        issueId: c.issueId,
        authorId: c.authorId,
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  }));

  return { issues, storage: "postgres" };
}

export interface CreateIssueInput {
  title: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  tag?: string;
  teamId?: TeamId;
  assigneeId?: string;
  blockedByKey?: string | null;
  dueLabel?: string;
}

export async function createIssue(input: CreateIssueInput): Promise<Issue> {
  const { issues } = await listIssues();
  const maxNum = issues.reduce((acc, item) => {
    const n = Number.parseInt(item.key.replace("CAD-", ""), 10);
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 151);

  const status = input.status ?? "backlog";
  const colCount = issues.filter((i) => i.status === status).length;
  const now = new Date().toISOString();
  const id = `iss-${Date.now()}`;
  const key = `CAD-${maxNum + 1}`;
  const dueLabel = input.dueLabel?.trim() || "Dec 29";

  const created: Issue = {
    id,
    key,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    status,
    priority: input.priority ?? "medium",
    tag: input.tag?.trim() || "Core",
    teamId: input.teamId ?? "core",
    assigneeId: input.assigneeId ?? "dhanu",
    blockedByKey: input.blockedByKey || null,
    prNumber: null,
    prState: null,
    dueLabel,
    isDueToday: dueLabel.toLowerCase() === "today",
    position: colCount,
    subtasks: [],
    comments: [],
    createdAt: now,
    updatedAt: now,
  };

  const db = getPgDb();
  if (!db) {
    const list = readLocalStore();
    list.push(created);
    writeLocalStore(list);
    return created;
  }

  await db.insert(issuesTable).values({
    id: created.id,
    key: created.key,
    title: created.title,
    description: created.description,
    status: created.status,
    priority: created.priority,
    tag: created.tag,
    teamId: created.teamId,
    assigneeId: created.assigneeId,
    blockedByKey: created.blockedByKey,
    prNumber: null,
    prState: null,
    dueLabel: created.dueLabel,
    isDueToday: created.isDueToday,
    position: created.position,
  });

  return created;
}

export interface UpdateIssueInput {
  title?: string;
  description?: string;
  status?: IssueStatus;
  priority?: IssuePriority;
  tag?: string;
  teamId?: TeamId;
  assigneeId?: string;
  blockedByKey?: string | null;
  dueLabel?: string;
  position?: number;
}

export async function updateIssue(id: string, patch: UpdateIssueInput): Promise<Issue | null> {
  const db = getPgDb();
  const now = new Date().toISOString();

  if (!db) {
    const list = readLocalStore();
    const idx = list.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const current = list[idx];
    const nextDue = patch.dueLabel !== undefined ? patch.dueLabel : current.dueLabel;
    const updated: Issue = {
      ...current,
      ...patch,
      dueLabel: nextDue,
      isDueToday: nextDue.toLowerCase() === "today",
      updatedAt: now,
    };
    list[idx] = updated;
    writeLocalStore(list);
    return updated;
  }

  const updateFields: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.title !== undefined) updateFields.title = patch.title;
  if (patch.description !== undefined) updateFields.description = patch.description;
  if (patch.status !== undefined) updateFields.status = patch.status;
  if (patch.priority !== undefined) updateFields.priority = patch.priority;
  if (patch.tag !== undefined) updateFields.tag = patch.tag;
  if (patch.teamId !== undefined) updateFields.teamId = patch.teamId;
  if (patch.assigneeId !== undefined) updateFields.assigneeId = patch.assigneeId;
  if (patch.blockedByKey !== undefined) updateFields.blockedByKey = patch.blockedByKey;
  if (patch.dueLabel !== undefined) {
    updateFields.dueLabel = patch.dueLabel;
    updateFields.isDueToday = patch.dueLabel.toLowerCase() === "today";
  }
  if (patch.position !== undefined) updateFields.position = patch.position;

  await db.update(issuesTable).set(updateFields).where(eq(issuesTable.id, id));
  const { issues } = await listIssues();
  return issues.find((i) => i.id === id) ?? null;
}

export async function deleteIssue(id: string): Promise<boolean> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalStore();
    const next = list.filter((i) => i.id !== id);
    if (next.length === list.length) return false;
    writeLocalStore(next);
    return true;
  }
  const deleted = await db.delete(issuesTable).where(eq(issuesTable.id, id)).returning({ id: issuesTable.id });
  return deleted.length > 0;
}

export async function deleteIssuesBulk(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0;
  const db = getPgDb();
  if (!db) {
    const list = readLocalStore();
    const idSet = new Set(ids);
    const next = list.filter((i) => !idSet.has(i.id));
    const removed = list.length - next.length;
    writeLocalStore(next);
    return removed;
  }
  const deleted = await db
    .delete(issuesTable)
    .where(inArray(issuesTable.id, ids))
    .returning({ id: issuesTable.id });
  return deleted.length;
}

export async function deleteAllIssues(): Promise<number> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalStore();
    const count = list.length;
    writeLocalStore([]);
    return count;
  }
  const deleted = await db
    .delete(issuesTable)
    .returning({ id: issuesTable.id });
  return deleted.length;
}

export async function addSubtask(issueId: string, title: string): Promise<Subtask | null> {
  const db = getPgDb();
  const id = `sub-${Date.now()}`;
  if (!db) {
    const list = readLocalStore();
    const issue = list.find((i) => i.id === issueId);
    if (!issue) return null;
    const sub: Subtask = { id, issueId, title: title.trim(), done: false, position: issue.subtasks.length };
    issue.subtasks.push(sub);
    issue.updatedAt = new Date().toISOString();
    writeLocalStore(list);
    return sub;
  }

  const existing = await db.select().from(subtasksTable).where(eq(subtasksTable.issueId, issueId));
  const sub: Subtask = { id, issueId, title: title.trim(), done: false, position: existing.length };
  await db.insert(subtasksTable).values(sub);
  return sub;
}

export async function toggleSubtask(issueId: string, subtaskId: string, done: boolean): Promise<boolean> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalStore();
    const issue = list.find((i) => i.id === issueId);
    if (!issue) return false;
    const sub = issue.subtasks.find((s) => s.id === subtaskId);
    if (!sub) return false;
    sub.done = done;
    issue.updatedAt = new Date().toISOString();
    writeLocalStore(list);
    return true;
  }

  const updated = await db
    .update(subtasksTable)
    .set({ done })
    .where(eq(subtasksTable.id, subtaskId))
    .returning({ id: subtasksTable.id });
  return updated.length > 0;
}

export async function addComment(issueId: string, authorId: string, body: string): Promise<Comment | null> {
  const db = getPgDb();
  const id = `cmt-${Date.now()}`;
  const createdAt = new Date().toISOString();

  if (!db) {
    const list = readLocalStore();
    const issue = list.find((i) => i.id === issueId);
    if (!issue) return null;
    const comment: Comment = { id, issueId, authorId, body: body.trim(), createdAt };
    issue.comments.push(comment);
    issue.updatedAt = createdAt;
    writeLocalStore(list);
    return comment;
  }

  await db.insert(commentsTable).values({ id, issueId, authorId, body: body.trim() });
  return { id, issueId, authorId, body: body.trim(), createdAt };
}

// --- Custom Endpoint Providers ---

interface StoredProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  models: string[];
  isActive: boolean;
  createdAt: string;
}

const PROVIDERS_FILE = path.join(DATA_DIR, "providers.json");
let memoryProviders: StoredProvider[] | null = null;

function maskKey(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  if (s.length <= 8) return "••••••••";
  return `${s.slice(0, 5)}••••${s.slice(-4)}`;
}

function toPublicProvider(p: StoredProvider): ProviderConfig {
  return {
    id: p.id,
    name: p.name,
    baseUrl: p.baseUrl,
    apiKeyMasked: maskKey(p.apiKey),
    hasApiKey: Boolean(p.apiKey.trim()),
    selectedModel: p.selectedModel,
    models: p.models,
    isActive: p.isActive,
    createdAt: p.createdAt,
  };
}

function readLocalProviders(): StoredProvider[] {
  if (memoryProviders) return memoryProviders;
  try {
    if (fs.existsSync(PROVIDERS_FILE)) {
      memoryProviders = JSON.parse(fs.readFileSync(PROVIDERS_FILE, "utf8")) as StoredProvider[];
      return memoryProviders;
    }
  } catch {
    // ignore
  }
  memoryProviders = [];
  return memoryProviders;
}

function writeLocalProviders(list: StoredProvider[]): void {
  memoryProviders = list;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(PROVIDERS_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // ignore on read-only fs
  }
}

export async function listProviders(): Promise<ProviderConfig[]> {
  const db = getPgDb();
  if (!db) {
    return readLocalProviders().map(toPublicProvider);
  }
  const rows = await db
    .select()
    .from(providersTable)
    .orderBy(desc(providersTable.createdAt));

  return rows.map((r) =>
    toPublicProvider({
      id: r.id,
      name: r.name,
      baseUrl: r.baseUrl,
      apiKey: r.apiKey,
      selectedModel: r.selectedModel,
      models: JSON.parse(r.modelsJson || "[]") as string[],
      isActive: r.isActive,
      createdAt: r.createdAt.toISOString(),
    })
  );
}

export async function getRawProviderById(id: string): Promise<StoredProvider | null> {
  const db = getPgDb();
  if (!db) {
    return readLocalProviders().find((p) => p.id === id) ?? null;
  }
  const rows = await db.select().from(providersTable).where(eq(providersTable.id, id)).limit(1);
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    baseUrl: r.baseUrl,
    apiKey: r.apiKey,
    selectedModel: r.selectedModel,
    models: JSON.parse(r.modelsJson || "[]") as string[],
    isActive: r.isActive,
    createdAt: r.createdAt.toISOString(),
  };
}

export async function createProvider(input: {
  name: string;
  baseUrl: string;
  apiKey: string;
  selectedModel: string;
  models: string[];
}): Promise<ProviderConfig> {
  const id = `prv-${Date.now()}`;
  const createdAt = new Date().toISOString();
  const db = getPgDb();

  if (!db) {
    const list = readLocalProviders();
    const isActive = list.length === 0;
    const item: StoredProvider = {
      id,
      name: input.name.trim(),
      baseUrl: input.baseUrl.trim().replace(/\/+$/, ""),
      apiKey: input.apiKey.trim(),
      selectedModel: input.selectedModel.trim(),
      models: input.models,
      isActive,
      createdAt,
    };
    list.unshift(item);
    writeLocalProviders(list);
    return toPublicProvider(item);
  }

  const existing = await db.select({ id: providersTable.id }).from(providersTable).limit(1);
  const isActive = existing.length === 0;
  const cleanUrl = input.baseUrl.trim().replace(/\/+$/, "");

  await db.insert(providersTable).values({
    id,
    name: input.name.trim(),
    baseUrl: cleanUrl,
    apiKey: input.apiKey.trim(),
    selectedModel: input.selectedModel.trim(),
    modelsJson: JSON.stringify(input.models),
    isActive,
  });

  return toPublicProvider({
    id,
    name: input.name.trim(),
    baseUrl: cleanUrl,
    apiKey: input.apiKey.trim(),
    selectedModel: input.selectedModel.trim(),
    models: input.models,
    isActive,
    createdAt,
  });
}

export async function updateProvider(
  id: string,
  patch: {
    selectedModel?: string;
    models?: string[];
    isActive?: boolean;
  }
): Promise<ProviderConfig | null> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalProviders();
    const target = list.find((p) => p.id === id);
    if (!target) return null;
    if (patch.isActive) {
      for (const p of list) p.isActive = p.id === id;
    }
    if (patch.selectedModel !== undefined) target.selectedModel = patch.selectedModel;
    if (patch.models !== undefined) target.models = patch.models;
    writeLocalProviders(list);
    return toPublicProvider(target);
  }

  if (patch.isActive) {
    await db.update(providersTable).set({ isActive: false });
  }
  const updates: Record<string, unknown> = {};
  if (patch.isActive !== undefined) updates.isActive = patch.isActive;
  if (patch.selectedModel !== undefined) updates.selectedModel = patch.selectedModel;
  if (patch.models !== undefined) updates.modelsJson = JSON.stringify(patch.models);

  await db.update(providersTable).set(updates).where(eq(providersTable.id, id));
  const all = await listProviders();
  return all.find((p) => p.id === id) ?? null;
}

export async function deleteProvider(id: string): Promise<boolean> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalProviders();
    const next = list.filter((p) => p.id !== id);
    if (next.length === list.length) return false;
    writeLocalProviders(next);
    return true;
  }
  const deleted = await db
    .delete(providersTable)
    .where(eq(providersTable.id, id))
    .returning({ id: providersTable.id });
  return deleted.length > 0;
}

// --- Master Categories ---

interface StoredCategory extends CategoryItem {
  userId: string;
}

const DEFAULT_CATEGORIES: CategoryItem[] = [
  { id: "general", name: "General", color: "#52525B" },
  { id: "work", name: "Work", color: "#2563EB" },
  { id: "personal", name: "Personal", color: "#0D9488" },
  { id: "design", name: "Design", color: "#9333EA" },
  { id: "finance", name: "Finance", color: "#D97706" },
  { id: "study", name: "Study", color: "#16A34A" },
];

const CATEGORIES_FILE = path.join(DATA_DIR, "categories.json");
let memoryCategories: StoredCategory[] | null = null;

function readLocalCategories(): StoredCategory[] {
  if (memoryCategories) return memoryCategories;
  try {
    if (fs.existsSync(CATEGORIES_FILE)) {
      memoryCategories = JSON.parse(fs.readFileSync(CATEGORIES_FILE, "utf8")) as StoredCategory[];
      return memoryCategories;
    }
  } catch {
    // ignore
  }
  memoryCategories = [];
  return memoryCategories;
}

function writeLocalCategories(list: StoredCategory[]): void {
  memoryCategories = list;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CATEGORIES_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function listCategories(userId: string): Promise<CategoryItem[]> {
  const db = getPgDb();
  if (!db) {
    const all = readLocalCategories();
    const mine = all.filter((c) => c.userId === userId);
    if (mine.length === 0) {
      const seeded = DEFAULT_CATEGORIES.map((c) => ({
        id: `cat-${userId}-${c.id}`,
        userId,
        name: c.name,
        color: c.color,
      }));
      writeLocalCategories([...all, ...seeded]);
      return seeded.map(({ id, name, color }) => ({ id, name, color }));
    }
    return mine.map(({ id, name, color }) => ({ id, name, color }));
  }

  const rows = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.userId, userId))
    .orderBy(asc(categoriesTable.createdAt));

  if (rows.length === 0) {
    const seeded: CategoryItem[] = [];
    for (const c of DEFAULT_CATEGORIES) {
      const id = `cat-${userId}-${c.id}`;
      await db
        .insert(categoriesTable)
        .values({ id, userId, name: c.name, color: c.color })
        .onConflictDoNothing();
      seeded.push({ id, name: c.name, color: c.color });
    }
    return seeded;
  }

  return rows.map((r) => ({ id: r.id, name: r.name, color: r.color }));
}

export async function createCategory(input: {
  userId: string;
  name: string;
  color: string;
}): Promise<CategoryItem> {
  const id = `cat-${Date.now()}`;
  const cleanName = input.name.trim();
  const cleanColor = input.color.trim() || "#52525B";
  const db = getPgDb();

  if (!db) {
    const list = readLocalCategories();
    const item: StoredCategory = {
      id,
      userId: input.userId,
      name: cleanName,
      color: cleanColor,
    };
    list.push(item);
    writeLocalCategories(list);
    return { id, name: cleanName, color: cleanColor };
  }

  await db
    .insert(categoriesTable)
    .values({ id, userId: input.userId, name: cleanName, color: cleanColor });
  return { id, name: cleanName, color: cleanColor };
}

export async function deleteCategory(id: string, userId: string): Promise<boolean> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalCategories();
    const next = list.filter((c) => !(c.id === id && c.userId === userId));
    if (next.length === list.length) return false;
    writeLocalCategories(next);
    return true;
  }
  const deleted = await db
    .delete(categoriesTable)
    .where(and(eq(categoriesTable.id, id), eq(categoriesTable.userId, userId)))
    .returning({ id: categoriesTable.id });
  return deleted.length > 0;
}

// --- Calendar Events ---

const EVENTS_FILE = path.join(DATA_DIR, "events.json");
let memoryEvents: CalendarEvent[] | null = null;

function readLocalEvents(): CalendarEvent[] {
  if (memoryEvents) return memoryEvents;
  try {
    if (fs.existsSync(EVENTS_FILE)) {
      memoryEvents = JSON.parse(fs.readFileSync(EVENTS_FILE, "utf8")) as CalendarEvent[];
      return memoryEvents;
    }
  } catch {
    // ignore
  }
  memoryEvents = [];
  return memoryEvents;
}

function writeLocalEvents(list: CalendarEvent[]): void {
  memoryEvents = list;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(EVENTS_FILE, JSON.stringify(list, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function listEvents(userId: string): Promise<CalendarEvent[]> {
  const db = getPgDb();
  if (!db) {
    return readLocalEvents()
      .filter((e) => e.userId === userId)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }

  const rows = await db
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.userId, userId))
    .orderBy(asc(eventsTable.date), asc(eventsTable.startTime));

  return rows.map((r) => ({
    id: r.id,
    userId: r.userId,
    title: r.title,
    description: r.description,
    date: r.date,
    startTime: r.startTime,
    endTime: r.endTime,
    type: r.type as EventType,
    location: r.location,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createEvent(input: {
  userId: string;
  title: string;
  description?: string;
  date: string;
  startTime?: string;
  endTime?: string;
  type?: EventType;
  location?: string;
}): Promise<CalendarEvent> {
  const id = `evt-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const createdAt = new Date().toISOString();
  const item: CalendarEvent = {
    id,
    userId: input.userId,
    title: input.title.trim(),
    description: input.description?.trim() ?? "",
    date: input.date.trim(),
    startTime: input.startTime?.trim() || "09:00",
    endTime: input.endTime?.trim() || "10:00",
    type: input.type ?? "meeting",
    location: input.location?.trim() ?? "",
    createdAt,
  };

  const db = getPgDb();
  if (!db) {
    const list = readLocalEvents();
    list.push(item);
    writeLocalEvents(list);
    return item;
  }

  await db.insert(eventsTable).values({
    id: item.id,
    userId: item.userId,
    title: item.title,
    description: item.description,
    date: item.date,
    startTime: item.startTime,
    endTime: item.endTime,
    type: item.type,
    location: item.location,
  });

  return item;
}

export async function deleteEvent(id: string, userId: string): Promise<boolean> {
  const db = getPgDb();
  if (!db) {
    const list = readLocalEvents();
    const next = list.filter((e) => !(e.id === id && e.userId === userId));
    if (next.length === list.length) return false;
    writeLocalEvents(next);
    return true;
  }
  const deleted = await db
    .delete(eventsTable)
    .where(and(eq(eventsTable.id, id), eq(eventsTable.userId, userId)))
    .returning({ id: eventsTable.id });
  return deleted.length > 0;
}

export async function deleteEventsBulk(ids: string[], userId: string): Promise<number> {
  if (ids.length === 0) return 0;
  const db = getPgDb();
  if (!db) {
    const list = readLocalEvents();
    const idSet = new Set(ids);
    const next = list.filter((e) => !(e.userId === userId && idSet.has(e.id)));
    const removed = list.length - next.length;
    writeLocalEvents(next);
    return removed;
  }
  const deleted = await db
    .delete(eventsTable)
    .where(and(eq(eventsTable.userId, userId), inArray(eventsTable.id, ids)))
    .returning({ id: eventsTable.id });
  return deleted.length;
}
