import type {
  SafetyDecision,
  ScheduledOccurrence,
  SessionResult,
  UserProfile,
  WeekPlan,
} from '../domain/types';

export const CURRENT_STORAGE_SCHEMA_VERSION = 1;

export interface WorkoutRepository {
  getSchemaVersion(): Promise<number>;
  migrateIfNeeded(): Promise<void>;

  getProfile(): Promise<UserProfile | null>;
  saveProfile(profile: UserProfile): Promise<void>;

  getLatestSafetyDecision(): Promise<SafetyDecision | null>;
  saveSafetyDecision(decision: SafetyDecision): Promise<void>;

  getWeekPlan(weekStartDate: string): Promise<WeekPlan | null>;
  saveWeekPlan(plan: WeekPlan): Promise<void>;

  listOccurrences(fromLocalDate: string, toLocalDate: string): Promise<ScheduledOccurrence[]>;
  upsertOccurrence(occurrence: ScheduledOccurrence): Promise<void>;
  saveOccurrences(occurrences: ScheduledOccurrence[]): Promise<void>;

  appendSessionResult(result: SessionResult): Promise<void>;
  listSessionResults(limit?: number): Promise<SessionResult[]>;

  clearAll(): Promise<void>;
}
