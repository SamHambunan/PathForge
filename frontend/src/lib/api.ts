import type { TrackValue } from "@/lib/tracks";

export interface Learner {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface LessonStub {
  id: number;
  module_id: number;
  title: string;
  summary: string;
  order_index: number;
  estimated_minutes: number | null;
  is_hydrated: boolean;
  is_completed: boolean;
  completed_at: string | null;
  generated_at: string | null;
  is_weak_topic: boolean;
  latest_score_percent: number | null;
}

export interface QuickCheckQuestionResult {
  id: string;
  selected_index: number;
  correct_index: number;
  is_correct: boolean;
  explanation: string;
}

export interface QuickCheckAttempt {
  id: number;
  lesson_id: number;
  score_percent: number;
  correct_count: number;
  total_questions: number;
  passed: boolean;
  is_weak_topic: boolean;
  answers: Record<string, number>;
  results: QuickCheckQuestionResult[];
  created_at: string | null;
}

export interface LessonCodeAnnotation {
  line: string;
  note: string;
}

export interface LessonAnnotatedCode {
  language: string;
  code: string;
  annotations: LessonCodeAnnotation[];
}

export interface LessonPitfall {
  title: string;
  explanation: string;
}

export interface LessonPlaygroundExercise {
  prompt: string;
  language: "javascript" | "python";
  starter_code: string;
}

export interface LessonQuickCheckItem {
  id: string;
  question: string;
  options: string[];
}

export interface LessonContent {
  objectives: string[];
  explanation_markdown: string;
  mermaid_diagram: string;
  annotated_code: LessonAnnotatedCode;
  common_pitfalls: LessonPitfall[];
  playground_exercise: LessonPlaygroundExercise;
  quick_check: LessonQuickCheckItem[];
}

export interface LessonDetail extends LessonStub {
  content: LessonContent | null;
  latest_quick_check_attempt?: QuickCheckAttempt | null;
  module?: {
    id: number;
    title: string;
    order_index: number;
  };
  roadmap?: {
    id: number;
    title: string;
    track: TrackValue;
    track_label: string;
  };
}

export interface LessonResponse {
  lesson: LessonDetail;
}

export interface QuickCheckSubmitResponse {
  attempt: QuickCheckAttempt;
  lesson: LessonDetail;
}

export interface RoadmapModule {
  id: number;
  roadmap_id: number;
  title: string;
  description: string;
  order_index: number;
  lessons: LessonStub[];
}

export interface RoadmapSummary {
  id: number;
  title: string;
  goal_prompt: string;
  track: TrackValue;
  track_label: string;
  summary: string;
  modules_count: number;
  lessons_count: number;
  completed_lessons_count: number;
  created_at: string;
  updated_at: string;
}

export interface RoadmapDetail extends RoadmapSummary {
  modules: RoadmapModule[];
}

export interface RoadmapsListResponse {
  roadmaps: RoadmapSummary[];
}

export interface DashboardAttempt {
  id: number;
  score_percent: number;
  passed: boolean;
  created_at: string | null;
  lesson: { id: number; title: string };
  roadmap: { id: number; title: string };
}

export interface DashboardResponse extends RoadmapsListResponse {
  progress: { completed: number; total: number; percentage: number };
  recent_quick_checks: DashboardAttempt[];
  weak_topics: DashboardAttempt[];
  passed_lessons_count: number;
}

export interface RoadmapResponse {
  roadmap: RoadmapDetail;
}

export type ReorderDirection = "up" | "down";

export interface ModuleResponse {
  module: RoadmapModule;
}

export interface ModulesReorderResponse {
  modules: RoadmapModule[];
}

export interface LessonStubResponse {
  lesson: LessonStub;
}

export interface LessonsReorderResponse {
  lessons: LessonStub[];
}

export interface AuthResponse {
  token: string;
  learner: Learner;
}

export interface MeResponse {
  learner: Learner;
}

export type ValidationErrors = Record<string, string[]>;

export class ApiError extends Error {
  status: number;
  errors?: ValidationErrors;

  constructor(status: number, message: string, errors?: ValidationErrors) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

const TOKEN_KEY = "pathforge_token";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export function getStoredToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(TOKEN_KEY);
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const token = getStoredToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      0,
      "Unable to reach the Pathforge API. Check your connection and try again.",
    );
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : `Request failed (${response.status}).`;
    const errors =
      payload && typeof payload.errors === "object" && payload.errors !== null
        ? (payload.errors as ValidationErrors)
        : undefined;
    throw new ApiError(response.status, message, errors);
  }

  return payload as T;
}

export function registerLearner(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function loginLearner(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function fetchCurrentLearner(signal?: AbortSignal): Promise<MeResponse> {
  return apiFetch<MeResponse>("/api/auth/me", {
    method: "GET",
    signal,
  });
}

export function logoutLearner(): Promise<{ message: string }> {
  return apiFetch<{ message: string }>("/api/auth/logout", {
    method: "POST",
  });
}

export function fetchDashboard(signal?: AbortSignal): Promise<DashboardResponse> {
  return apiFetch<DashboardResponse>("/api/dashboard", { signal });
}

export function fetchRoadmap(
  roadmapId: number,
  signal?: AbortSignal,
): Promise<RoadmapResponse> {
  return apiFetch<RoadmapResponse>(`/api/roadmaps/${roadmapId}`, {
    method: "GET",
    signal,
  });
}

export function generateRoadmap(input: {
  goal_prompt: string;
  track: TrackValue | null;
}): Promise<RoadmapResponse> {
  return apiFetch<RoadmapResponse>("/api/roadmaps/generate", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateRoadmap(
  roadmapId: number,
  input: { title?: string; track?: TrackValue },
): Promise<RoadmapResponse> {
  return apiFetch<RoadmapResponse>(`/api/roadmaps/${roadmapId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteRoadmap(roadmapId: number): Promise<void> {
  return apiFetch<void>(`/api/roadmaps/${roadmapId}`, {
    method: "DELETE",
  });
}

export function createModule(
  roadmapId: number,
  input: { title: string; description?: string },
): Promise<ModuleResponse> {
  return apiFetch<ModuleResponse>(`/api/roadmaps/${roadmapId}/modules`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateModule(
  moduleId: number,
  input: { title?: string; description?: string },
): Promise<ModuleResponse> {
  return apiFetch<ModuleResponse>(`/api/modules/${moduleId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteModule(moduleId: number): Promise<void> {
  return apiFetch<void>(`/api/modules/${moduleId}`, {
    method: "DELETE",
  });
}

export function reorderModule(
  moduleId: number,
  direction: ReorderDirection,
): Promise<ModulesReorderResponse> {
  return apiFetch<ModulesReorderResponse>(`/api/modules/${moduleId}/reorder`, {
    method: "POST",
    body: JSON.stringify({ direction }),
  });
}

export function createLesson(
  moduleId: number,
  input: { title: string; summary?: string; estimated_minutes?: number | null },
): Promise<LessonStubResponse> {
  return apiFetch<LessonStubResponse>(`/api/modules/${moduleId}/lessons`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateLesson(
  lessonId: number,
  input: { title?: string; summary?: string; estimated_minutes?: number | null },
): Promise<LessonStubResponse> {
  return apiFetch<LessonStubResponse>(`/api/lessons/${lessonId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function deleteLesson(lessonId: number): Promise<void> {
  return apiFetch<void>(`/api/lessons/${lessonId}`, {
    method: "DELETE",
  });
}

export function reorderLesson(
  lessonId: number,
  direction: ReorderDirection,
): Promise<LessonsReorderResponse> {
  return apiFetch<LessonsReorderResponse>(`/api/lessons/${lessonId}/reorder`, {
    method: "POST",
    body: JSON.stringify({ direction }),
  });
}

export function fetchLesson(
  lessonId: number,
  signal?: AbortSignal,
): Promise<LessonResponse> {
  return apiFetch<LessonResponse>(`/api/lessons/${lessonId}`, {
    method: "GET",
    signal,
  });
}

export function updateLessonCompletion(
  lessonId: number,
  isCompleted: boolean,
): Promise<LessonResponse> {
  return apiFetch<LessonResponse>(`/api/lessons/${lessonId}/completion`, {
    method: "PATCH",
    body: JSON.stringify({ is_completed: isCompleted }),
  });
}

export function submitQuickCheck(
  lessonId: number,
  answers: Record<string, number>,
): Promise<QuickCheckSubmitResponse> {
  return apiFetch<QuickCheckSubmitResponse>(`/api/lessons/${lessonId}/quick-check`, {
    method: "POST",
    body: JSON.stringify({ answers }),
  });
}

export interface TutorMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface TutorMessagesResponse {
  messages: TutorMessage[];
}

export function fetchTutorMessages(lessonId: number): Promise<TutorMessagesResponse> {
  return apiFetch<TutorMessagesResponse>(`/api/lessons/${lessonId}/tutor/messages`, {
    cache: "no-store",
  });
}

export function sendTutorMessage(
  lessonId: number,
  message: string,
): Promise<TutorMessagesResponse> {
  return apiFetch<TutorMessagesResponse>(`/api/lessons/${lessonId}/tutor/messages`, {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export type PlaygroundLanguage = "javascript" | "python";

export const PLAYGROUND_LANGUAGE_LABELS: Record<PlaygroundLanguage, string> = {
  javascript: "JavaScript",
  python: "Python",
};

export interface CodeReviewDimension {
  score: number;
  feedback: string;
}

export interface CodeReviewBug {
  severity: "low" | "medium" | "high" | "critical";
  line_hint: string;
  description: string;
  fix_suggestion: string;
}

export interface CodeReview {
  overall_score: number;
  summary: string;
  correctness: CodeReviewDimension;
  readability: CodeReviewDimension;
  maintainability: CodeReviewDimension;
  bugs: CodeReviewBug[];
  next_steps: string[];
}

export interface PlaygroundSubmission {
  id: number;
  lesson_id: number | null;
  lesson?: {
    id: number;
    title: string;
  } | null;
  language: PlaygroundLanguage;
  language_label: string;
  code: string;
  execution_output: string | null;
  execution_error: string | null;
  review: CodeReview | null;
  created_at: string;
}

export interface PlaygroundSubmissionsResponse {
  submissions: PlaygroundSubmission[];
}

export interface PlaygroundSubmissionResponse {
  submission: PlaygroundSubmission;
}

export function fetchPlaygroundSubmissions(
  lessonId?: number,
  signal?: AbortSignal,
): Promise<PlaygroundSubmissionsResponse> {
  const query =
    typeof lessonId === "number"
      ? `?lesson_id=${encodeURIComponent(String(lessonId))}`
      : "";

  return apiFetch<PlaygroundSubmissionsResponse>(
    `/api/playground/submissions${query}`,
    {
      method: "GET",
      signal,
    },
  );
}

export function submitPlaygroundReview(input: {
  language: PlaygroundLanguage;
  code: string;
  lesson_id?: number | null;
  execution_output?: string | null;
  execution_error?: string | null;
}): Promise<PlaygroundSubmissionResponse> {
  return apiFetch<PlaygroundSubmissionResponse>("/api/playground/review", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
