export type TrackValue =
  | "web_development"
  | "mobile_development"
  | "backend"
  | "databases"
  | "software_architecture"
  | "cybersecurity"
  | "devops_cloud"
  | "systems_programming"
  | "software_testing_qa";

export interface TrackOption {
  value: TrackValue;
  label: string;
}

export const CANONICAL_TRACKS: readonly TrackOption[] = [
  { value: "web_development", label: "Web Development" },
  { value: "mobile_development", label: "Mobile Development" },
  { value: "backend", label: "Backend" },
  { value: "databases", label: "Databases" },
  { value: "software_architecture", label: "Software Architecture" },
  { value: "cybersecurity", label: "Cybersecurity" },
  { value: "devops_cloud", label: "DevOps/Cloud" },
  { value: "systems_programming", label: "Systems Programming" },
  { value: "software_testing_qa", label: "Software Testing/QA" },
] as const;

export interface SamplePrompt {
  label: string;
  track: TrackValue;
  prompt: string;
}

export const SAMPLE_PROMPTS: readonly SamplePrompt[] = [
  {
    label: "PostgreSQL Query & Indexing Mastery",
    track: "databases",
    prompt:
      "I want to master PostgreSQL schema design, B-tree and composite indexes, EXPLAIN ANALYZE query plans, and safe database transactions for production APIs.",
  },
  {
    label: "Production REST APIs & Auth",
    track: "backend",
    prompt:
      "Teach me how to build clean, testable REST APIs with token authentication, strict input validation, transactional writes, and resilient third-party retries.",
  },
  {
    label: "Type-Safe React & App Router",
    track: "web_development",
    prompt:
      "Help me go from basic React components to building accessible, responsive Next.js App Router interfaces with TypeScript and clean client-server boundaries.",
  },
] as const;
