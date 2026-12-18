export type IssueStatus = "backlog" | "in_progress" | "in_review" | "done";
export type IssuePriority = "urgent" | "high" | "medium" | "low";
export type PrState = "passing" | "approved" | "running" | null;
export type TeamId = "core" | "api" | "design";
export type ViewMode = "board" | "list" | "calendar" | "cycle" | "settings";
export type EventType = "meeting" | "discussion" | "focus" | "deadline";

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  type: EventType;
  location: string;
  createdAt: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  color: string;
}

export interface ProviderConfig {
  id: string;
  name: string;
  baseUrl: string;
  apiKeyMasked: string;
  hasApiKey: boolean;
  selectedModel: string;
  models: string[];
  isActive: boolean;
  createdAt: string;
}
export type FocusFilter = "all" | "my_focus" | "blocked" | "pr_ready" | "due_today";

export interface Member {
  id: string;
  name: string;
  initials: string;
  role: string;
  color: string;
}

export interface Subtask {
  id: string;
  issueId: string;
  title: string;
  done: boolean;
  position: number;
}

export interface Comment {
  id: string;
  issueId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Issue {
  id: string;
  key: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  tag: string;
  teamId: TeamId;
  assigneeId: string;
  blockedByKey: string | null;
  prNumber: number | null;
  prState: PrState;
  dueLabel: string;
  isDueToday: boolean;
  position: number;
  subtasks: Subtask[];
  comments: Comment[];
  createdAt: string;
  updatedAt: string;
}

export interface ColumnConfig {
  id: IssueStatus;
  label: string;
  wipLimit: number | null;
}

export const COLUMNS: ColumnConfig[] = [
  { id: "backlog", label: "Backlog", wipLimit: null },
  { id: "in_progress", label: "In Progress", wipLimit: 4 },
  { id: "in_review", label: "In Review", wipLimit: 3 },
  { id: "done", label: "Done", wipLimit: null },
];

export const MEMBERS: Member[] = [
  { id: "dhanu", name: "Dhanu", initials: "DN", role: "Owner", color: "#2563EB" },
  { id: "arif", name: "Arif", initials: "AR", role: "Member", color: "#4F46E5" },
  { id: "mika", name: "Mika", initials: "MK", role: "Member", color: "#D97706" },
];

export const TEAMS: { id: TeamId; name: string; color: string }[] = [
  { id: "core", name: "Personal", color: "#2563EB" },
  { id: "api", name: "Work", color: "#D97706" },
  { id: "design", name: "Projects", color: "#16A34A" },
];
