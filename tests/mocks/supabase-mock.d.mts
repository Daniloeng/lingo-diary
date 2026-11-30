/* Types for the in-memory Supabase fake used by tests. */
import type { Server } from "node:http";

type Row = Record<string, string | null> & { id: string };
type User = { id: string; email: string; [key: string]: unknown };

export const TEST_PASSWORD: string;

export function createMockSupabase(): {
  server: Server;
  readonly state: {
    users: Map<string, { user: User; password: string }>;
    profiles: Map<string, Row>;
    tokens: Map<string, User>;
    codes: Map<string, User>;
    requests: Array<{ method: string; path: string; search: string; body: unknown }>;
    tables: Record<"diary_entries" | "vocabulary" | "readings" | "listening_attempts" | "describe_attempts" | "conversations" | "study_log", Array<Record<string, unknown> & { id: string; user_id: string }>>;
  };
  addUser(input: { email: string; password?: string; fullName?: string | null; meta?: Record<string, unknown> }): User;
  reset(): void;
  listen(port?: number): Promise<string>;
  close(): Promise<void>;
};
